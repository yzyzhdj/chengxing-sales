import { createHash, randomBytes } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from '../config.js';
import type { SessionUser } from '@chengxing/contracts';
import { forbidden, unauthorized } from './errors.js';

export const SESSION_COOKIE = 'cx_session';

export const hashSessionToken = (token: string) => createHash('sha256').update(token).digest('hex');
export const newSessionToken = () => randomBytes(32).toString('base64url');

export function setSessionCookie(reply: FastifyReply, token: string) {
  reply.setCookie(SESSION_COOKIE, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: Math.floor(config.sessionDays * 24 * 60 * 60),
  });
}

export function clearSessionCookie(reply: FastifyReply) {
  reply.clearCookie(SESSION_COOKIE, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
  });
}

export function requireUser(request: FastifyRequest): SessionUser {
  if (!request.authUser) throw unauthorized();
  return request.authUser;
}

export function requireAdmin(request: FastifyRequest): SessionUser {
  const user = requireUser(request);
  if (user.role !== 'ADMIN') throw forbidden('仅管理员可执行此操作');
  return user;
}

export function isAllowedWriteOrigin(request: FastifyRequest): boolean {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    const parsed = new URL(origin);
    const configured = new URL(config.webOrigin);
    return parsed.origin === configured.origin || parsed.host === request.headers.host;
  } catch {
    return false;
  }
}

export function checkWriteOrigin(request: FastifyRequest): void {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method) && !isAllowedWriteOrigin(request)) {
    throw forbidden('请求来源不受信任');
  }
}
