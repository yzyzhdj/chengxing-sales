import { config } from '../config.js';

const WECOM_API = 'https://qyapi.weixin.qq.com/cgi-bin';
const TOKEN_SAFETY_MS = 60_000;

interface CachedToken {
  token: string;
  expiresAt: number;
}

let cachedToken: CachedToken | null = null;

/** 是否已配置企业微信（CorpID + AgentId + Secret 齐全）。未配置时相关能力整体禁用。 */
export function isWecomConfigured(): boolean {
  return Boolean(config.wecomCorpId && config.wecomAgentId && config.wecomSecret);
}

interface WecomErrorBody {
  errcode?: number;
  errmsg?: string;
}

async function wecomFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  if (!response.ok) {
    throw new Error(`企业微信接口 HTTP ${response.status}`);
  }
  return await response.json() as T;
}

/** 获取并缓存 access_token（提前 60s 过期以规避边界）。 */
export async function getAccessToken(): Promise<string> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + TOKEN_SAFETY_MS) {
    return cachedToken.token;
  }
  const url = `${WECOM_API}/gettoken?corpid=${encodeURIComponent(config.wecomCorpId)}&corpsecret=${encodeURIComponent(config.wecomSecret)}`;
  const data = await wecomFetch<WecomErrorBody & { access_token?: string; expires_in?: number }>(url);
  if (data.errcode !== 0 || !data.access_token) {
    throw new Error(`获取企业微信 access_token 失败：${data.errcode ?? '?'} ${data.errmsg ?? ''}`.trim());
  }
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 7200) * 1000,
  };
  return cachedToken.token;
}

/** 用 OAuth2 授权码换取企业微信成员 UserID；非企业成员仅有 OpenId 时返回 null。 */
export async function getUserIdByCode(code: string): Promise<string | null> {
  const token = await getAccessToken();
  const url = `${WECOM_API}/auth/getuserinfo?access_token=${token}&code=${encodeURIComponent(code)}`;
  const data = await wecomFetch<WecomErrorBody & { UserId?: string; OpenId?: string }>(url);
  if (data.errcode !== 0) {
    throw new Error(`企业微信授权校验失败：${data.errcode} ${data.errmsg ?? ''}`.trim());
  }
  return data.UserId ?? null;
}

export interface WecomUserDetail {
  name?: string;
  mobile?: string;
  email?: string;
}

/** 读取企业微信成员详情（用于自动建号时填充姓名）。 */
export async function getUserDetail(userid: string): Promise<WecomUserDetail | null> {
  const token = await getAccessToken();
  const url = `${WECOM_API}/user/get?access_token=${token}&userid=${encodeURIComponent(userid)}`;
  const data = await wecomFetch<WecomErrorBody & WecomUserDetail>(url);
  if (data.errcode !== 0) return null;
  return { name: data.name, mobile: data.mobile, email: data.email };
}

/** 向指定企业微信成员发送文本消息（应用消息）。 */
export async function sendTextMessage(userid: string, content: string): Promise<void> {
  const token = await getAccessToken();
  const url = `${WECOM_API}/message/send?access_token=${token}`;
  const data = await wecomFetch<WecomErrorBody & { invaliduser?: string }>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      touser: userid,
      msgtype: 'text',
      agentid: Number(config.wecomAgentId),
      text: { content },
    }),
  });
  if (data.errcode !== 0) {
    throw new Error(`企业微信消息发送失败：${data.errcode} ${data.errmsg ?? ''}`.trim());
  }
}

/** 拼接企业微信 OAuth2 网页授权地址（snsapi_base 静默授权）。 */
export function buildAuthorizeUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    appid: config.wecomCorpId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'snsapi_base',
    state,
  });
  return `https://open.weixin.qq.com/connect/oauth2/authorize?${params.toString()}#wechat_redirect`;
}
