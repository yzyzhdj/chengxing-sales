import type { FastifyInstance, FastifyRequest } from 'fastify';
import { config } from '../config.js';
import { ApiError } from '../lib/errors.js';
import { hashSessionToken, newSessionToken, setSessionCookie } from '../lib/http.js';
import { hashPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';
import { buildAuthorizeUrl, getUserDetail, getUserIdByCode, isWecomConfigured } from '../lib/wecom.js';

const wecomDisabled = () => new ApiError(503, 'WECOM_DISABLED', '企业微信登录未启用，请联系管理员配置');

/** 回调地址的站点根：优先 PUBLIC_BASE_URL（公网 HTTPS），否则由请求推断。 */
function resolveBaseUrl(request: FastifyRequest): string {
  if (config.publicBaseUrl) return config.publicBaseUrl;
  const forwarded = request.headers['x-forwarded-proto'];
  const proto = (typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : '') || request.protocol;
  return `${proto}://${request.headers.host}`;
}

/** 仅允许站内相对路径，避免开放重定向。 */
function safeTarget(raw: unknown): string {
  const value = typeof raw === 'string' ? raw : '';
  if (!value.startsWith('/') || value.startsWith('//')) return '/dashboard';
  return value;
}

export async function wecomAuthRoutes(app: FastifyInstance): Promise<void> {
  // 供前端判断是否展示「企业微信登录」入口
  app.get('/api/auth/wecom/status', async () => ({ enabled: isWecomConfigured() }));

  // 企业微信工作台应用主页可直接指向该地址：/api/auth/wecom/authorize?target=/quick-entry
  app.get('/api/auth/wecom/authorize', async (request, reply) => {
    if (!isWecomConfigured()) throw wecomDisabled();
    const target = safeTarget((request.query as { target?: string }).target);
    const redirectUri = `${resolveBaseUrl(request)}/api/auth/wecom/callback`;
    return reply.redirect(buildAuthorizeUrl(redirectUri, target));
  });

  app.get('/api/auth/wecom/callback', async (request, reply) => {
    if (!isWecomConfigured()) throw wecomDisabled();
    const query = request.query as { code?: string; state?: string };
    const target = safeTarget(query.state);
    const fail = (reason: string) => reply.redirect(`/login?wecom=${reason}`);
    if (!query.code) return fail('error');

    try {
      const wecomUserId = await getUserIdByCode(query.code);
      if (!wecomUserId) return fail('notmember'); // 非企业成员，仅能拿到 OpenId

      let user = await prisma.user.findUnique({ where: { wecomUserId } });
      if (!user) {
        // 兼容：系统用户名恰好等于企微 UserID 时自动绑定
        const byUsername = await prisma.user.findUnique({ where: { username: wecomUserId } });
        if (byUsername) {
          user = await prisma.user.update({ where: { id: byUsername.id }, data: { wecomUserId } });
        } else if (config.wecomAutoCreateUser) {
          const detail = await getUserDetail(wecomUserId).catch(() => null);
          const passwordHash = await hashPassword(newSessionToken());
          user = await prisma.user.create({
            data: {
              username: wecomUserId,
              name: detail?.name?.slice(0, 30) || wecomUserId,
              passwordHash,
              role: 'SALES',
              wecomUserId,
            },
          });
        } else {
          return fail('unbound'); // 未绑定系统用户，需管理员先在系统中建立映射
        }
      }

      if (!user) return fail('unbound');
      if (user.status !== 'ACTIVE') return fail('disabled');
      const token = newSessionToken();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + config.sessionDays * 24 * 60 * 60 * 1000);
      await prisma.$transaction([
        prisma.session.create({ data: { tokenHash: hashSessionToken(token), userId: user.id, expiresAt } }),
        prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: now } }),
        prisma.session.deleteMany({ where: { expiresAt: { lte: now } } }),
      ]);
      setSessionCookie(reply, token);
      return reply.redirect(target);
    } catch (error) {
      request.log.error({ err: error }, '企业微信登录失败');
      return fail('error');
    }
  });
}
