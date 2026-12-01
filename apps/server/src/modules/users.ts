import type { FastifyInstance } from 'fastify';
import { resetPasswordSchema, userCreateSchema, userUpdateSchema, wecomBindSchema } from '@chengxing/contracts';
import { badRequest, conflict, notFound, parseInput } from '../lib/errors.js';
import { requireAdmin } from '../lib/http.js';
import { hashPassword } from '../lib/password.js';
import { prisma } from '../lib/prisma.js';
import { toSessionUser } from '../lib/serialize.js';
import { idParamSchema, userListQuerySchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

export async function userRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);

  app.get('/api/users', async (request) => {
    requireAdmin(request);
    const { page, pageSize, keyword, status, role } = parseInput(userListQuerySchema, request.query);
    const where = {
      ...(status ? { status } : {}),
      ...(role ? { role } : {}),
      ...(keyword ? { OR: [
        { username: { contains: keyword, mode: 'insensitive' as const } },
        { name: { contains: keyword, mode: 'insensitive' as const } },
      ] } : {}),
    };
    const [total, users] = await prisma.$transaction([
      prisma.user.count({ where }),
      prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return {
      items: users.map((user) => ({ ...toSessionUser(user), createdAt: user.createdAt.toISOString() })),
      total, page, pageSize,
    };
  });

  app.post('/api/users', async (request, reply) => {
    requireAdmin(request);
    const input = parseInput(userCreateSchema, request.body);
    const existing = await prisma.user.findUnique({ where: { username: input.username }, select: { id: true } });
    if (existing) throw conflict('用户名已存在', 'DUPLICATE_USERNAME');
    const passwordHash = await hashPassword(input.password);
    const user = await prisma.user.create({ data: { ...input, passwordHash } });
    reply.code(201);
    return { ...toSessionUser(user), createdAt: user.createdAt.toISOString() };
  });

  app.patch('/api/users/:id', async (request) => {
    const actor = requireAdmin(request);
    const { id } = parseInput(idParamSchema, request.params);
    const input = parseInput(userUpdateSchema, request.body);
    const target = await prisma.user.findUnique({ where: { id } });
    if (!target) throw notFound('用户不存在');
    if (actor.id === id && input.status === 'DISABLED') throw badRequest('不能停用当前登录账号', 'CANNOT_DISABLE_SELF');
    if (actor.id === id && input.role && input.role !== 'ADMIN') throw badRequest('不能移除自己的管理员权限', 'CANNOT_REMOVE_OWN_ADMIN');

    const user = await prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({ where: { id }, data: input });
      if (input.status === 'DISABLED') await tx.session.deleteMany({ where: { userId: id } });
      return updated;
    });
    return { ...toSessionUser(user), createdAt: user.createdAt.toISOString() };
  });

  app.post('/api/users/:id/reset-password', async (request) => {
    requireAdmin(request);
    const { id } = parseInput(idParamSchema, request.params);
    const { password } = parseInput(resetPasswordSchema, request.body);
    const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!target) throw notFound('用户不存在');
    const passwordHash = await hashPassword(password);
    await prisma.$transaction([
      prisma.user.update({ where: { id }, data: { passwordHash } }),
      prisma.session.deleteMany({ where: { userId: id } }),
    ]);
    return { success: true };
  });

  // 绑定 / 解绑企业微信账号（仅管理员）。传空表示解绑。
  app.patch('/api/users/:id/wecom', async (request) => {
    requireAdmin(request);
    const { id } = parseInput(idParamSchema, request.params);
    const { wecomUserId } = parseInput(wecomBindSchema, request.body);
    const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
    if (!target) throw notFound('用户不存在');
    const normalized = wecomUserId?.trim() || null;
    if (normalized) {
      const occupied = await prisma.user.findFirst({ where: { wecomUserId: normalized, NOT: { id } }, select: { id: true } });
      if (occupied) throw conflict('该企业微信账号已绑定其他用户', 'DUPLICATE_WECOM_USER');
    }
    const user = await prisma.user.update({ where: { id }, data: { wecomUserId: normalized } });
    return { ...toSessionUser(user), createdAt: user.createdAt.toISOString() };
  });
}
