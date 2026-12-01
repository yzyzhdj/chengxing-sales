import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const numberFromEnv = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  host: process.env.HOST ?? '0.0.0.0',
  port: numberFromEnv(process.env.PORT, 3000),
  webOrigin: process.env.WEB_ORIGIN ?? 'http://localhost:5173',
  adminUsername: process.env.ADMIN_USERNAME ?? 'admin',
  adminPassword: process.env.ADMIN_PASSWORD ?? 'Chengxing@2026',
  seedDemoData: process.env.SEED_DEMO_DATA === 'true',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  trustProxy: process.env.TRUST_PROXY === 'true',
  sessionDays: Math.max(1, numberFromEnv(process.env.SESSION_DAYS, 7)),
  // 企业微信对接（未配置时相关能力自动禁用，不影响既有账号密码登录）
  publicBaseUrl: (process.env.PUBLIC_BASE_URL ?? '').replace(/\/+$/, ''),
  wecomCorpId: process.env.WECOM_CORP_ID ?? '',
  wecomAgentId: process.env.WECOM_AGENT_ID ?? '',
  wecomSecret: process.env.WECOM_SECRET ?? '',
  wecomAutoCreateUser: process.env.WECOM_AUTO_CREATE_USER === 'true',
  wecomReminderToken: process.env.WECOM_REMINDER_TOKEN ?? '',
  webDist: path.resolve(fileURLToPath(new URL('.', import.meta.url)), '../../web/dist'),
} as const;
