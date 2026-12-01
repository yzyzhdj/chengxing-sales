import Fastify, { type FastifyError, type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { Prisma } from '@prisma/client';
import { ZodError } from 'zod';
import { config } from './config.js';
import { ApiError, validationError } from './lib/errors.js';
import { checkWriteOrigin } from './lib/http.js';
import { prisma } from './lib/prisma.js';
import { authRoutes, loadSession } from './modules/auth.js';
import { customerRoutes } from './modules/customers.js';
import { dashboardRoutes } from './modules/dashboard.js';
import { orderRoutes } from './modules/orders.js';
import { paymentRoutes } from './modules/payments.js';
import { purchaseOrderRoutes } from './modules/purchase-orders.js';
import { receiptRoutes } from './modules/receipts.js';
import { supplierRoutes } from './modules/suppliers.js';
import { userRoutes } from './modules/users.js';
import { visitRoutes } from './modules/visits.js';
import { wecomRoutes } from './modules/wecom.js';
import { wecomAuthRoutes } from './modules/wecom-auth.js';

export async function buildApp(options: { logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ?? config.nodeEnv !== 'test',
    trustProxy: config.trustProxy,
  });

  await app.register(cookie);
  await app.register(helmet);
  await app.register(rateLimit, {
    global: false,
    errorResponseBuilder: () => ({ code: 'RATE_LIMITED', message: '尝试过于频繁，请稍后再试' }),
  });
  if (config.nodeEnv !== 'production') {
    const allowed = new Set([config.webOrigin, 'http://localhost:5173', 'http://127.0.0.1:5173']);
    await app.register(cors, {
      credentials: true,
      origin: (origin, callback) => callback(null, !origin || allowed.has(origin)),
    });
  }

  app.decorateRequest('authUser', null);
  app.decorateRequest('sessionTokenHash', null);
  app.addHook('onRequest', async (request) => checkWriteOrigin(request));
  app.addHook('onRequest', loadSession);

  app.setNotFoundHandler((request, reply) => {
    if (config.nodeEnv === 'production' && ['GET', 'HEAD'].includes(request.method) && !request.raw.url?.startsWith('/api/')) {
      return reply.sendFile('index.html');
    }
    return reply.code(404).send({ code: 'NOT_FOUND', message: '接口不存在' });
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.code(error.statusCode).send({ code: error.code, message: error.message, ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}) });
    }
    if (error instanceof ZodError) {
      const apiError = validationError(error);
      return reply.code(400).send({ code: apiError.code, message: apiError.message, fieldErrors: apiError.fieldErrors });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? error.meta.target.join(',') : String(error.meta?.target ?? '');
        const message = target.includes('username') ? '用户名已存在' : target.includes('wecomUserId') ? '该企业微信账号已绑定其他用户' : target.includes('orderNo') ? '订单编号已存在' : target.includes('code') ? '客户编号已存在' : '唯一编号已存在';
        return reply.code(409).send({ code: 'DUPLICATE_RESOURCE', message });
      }
      if (error.code === 'P2025') return reply.code(404).send({ code: 'NOT_FOUND', message: '记录不存在' });
      if (error.code === 'P2003') return reply.code(400).send({ code: 'INVALID_RELATION', message: '关联记录无效' });
    }
    const httpError = error as FastifyError;
    const statusCode = typeof httpError.statusCode === 'number' ? httpError.statusCode : 500;
    if (statusCode === 429) return reply.code(429).send({ code: httpError.code || 'RATE_LIMITED', message: httpError.message });
    if (statusCode >= 400 && statusCode < 500) {
      return reply.code(statusCode).send({ code: httpError.code || 'BAD_REQUEST', message: httpError.message || '请求不正确' });
    }
    request.log.error(error);
    return reply.code(500).send({ code: 'INTERNAL_ERROR', message: '服务器内部错误' });
  });

  app.get('/api/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));
  await app.register(authRoutes);
  await app.register(wecomAuthRoutes);
  await app.register(wecomRoutes);
  await app.register(userRoutes);
  await app.register(customerRoutes);
  await app.register(orderRoutes);
  await app.register(visitRoutes);
  await app.register(dashboardRoutes);
  await app.register(supplierRoutes);
  await app.register(purchaseOrderRoutes);
  await app.register(receiptRoutes);
  await app.register(paymentRoutes);

  if (config.nodeEnv === 'production') {
    await app.register(fastifyStatic, { root: config.webDist, prefix: '/' });
  }

  app.addHook('onClose', async () => {
    await prisma.$disconnect();
  });
  return app;
}
