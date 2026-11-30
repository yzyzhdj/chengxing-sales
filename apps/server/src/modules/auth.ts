import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { changePasswordSchema, loginSchema } from '@chengxing/contracts';
import { config } from '../config.js';
import { parseInput, unauthorized } from '../lib/errors.js';
import { clearSessionCookie, hashSessionToken, newSessionToken, requireUser, SESSION_COOKIE, setSessionCookie } from '../lib/http.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';
import { toSessionUser } from '../lib/serialize.js';

export async function loadSession(request: FastifyRequest, reply: FastifyReply): Promise<void> {
  request.authUser = null;
  request.sessionTokenHash = null;
  const token = request.cookies[SESSION_COOKIE];
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  const session = await prisma.session.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!session || session.expiresAt <= new Date() || session.user.status !== 'ACTIVE') {
    if (session) await prisma.session.deleteMany({ where: { id: session.id } });
    clearSessionCookie(reply);
    return;
  }
  request.authUser = toSessionUser(session.user);
  request.sessionTokenHash = tokenHash;
}

export async function authenticate(request: FastifyRequest): Promise<void> {
  requireUser(request);
}

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post('/api/auth/login', {
    config: { rateLimit: { max: 5, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    const input = parseInput(loginSchema, request.body);
    const user = await prisma.user.findUnique({ where: { username: input.username } });
    if (!user || user.status !== 'ACTIVE' || !await verifyPassword(input.password, user.passwordHash)) {
      throw unauthorized('用户名或密码错误');
    }

    const token = newSessionToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + config.sessionDays * 24 * 60 * 60 * 1000);
    const [, updated] = await prisma.$transaction([
      prisma.session.create({ data: { tokenHash: hashSessionToken(token), userId: user.id, expiresAt } }),
      prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: now } }),
      prisma.session.deleteMany({ where: { expiresAt: { lte: now } } }),
    ]);
    setSessionCookie(reply, token);
    return { user: toSessionUser(updated) };
  });

  app.post('/api/auth/logout', async (request, reply) => {
    if (request.sessionTokenHash) {
      await prisma.session.deleteMany({ where: { tokenHash: request.sessionTokenHash } });
    }
    clearSessionCookie(reply);
    return { success: true };
  });

  app.get('/api/auth/me', { preHandler: authenticate }, async (request) => ({ user: requireUser(request) }));

  app.post('/api/auth/change-password', { preHandler: authenticate }, async (request) => {
    const actor = requireUser(request);
    const input = parseInput(changePasswordSchema, request.body);
    const user = await prisma.user.findUnique({ where: { id: actor.id } });
    if (!user || !await verifyPassword(input.oldPassword, user.passwordHash)) {
      throw unauthorized('原密码不正确');
    }
    const passwordHash = await hashPassword(input.newPassword);
    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.session.deleteMany({
        where: { userId: user.id, tokenHash: { not: request.sessionTokenHash ?? '' } },
      }),
    ]);
    return { success: true };
  });
}
