import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp({ logger: false });
});

afterAll(async () => {
  await app.close();
});

describe('无需数据库的核心 API', () => {
  it('提供健康检查', async () => {
    const response = await app.inject({ method: 'GET', url: '/api/health' });
    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ status: 'ok' });
  });

  it('未登录接口统一返回 401 code/message', async () => {
    for (const url of ['/api/auth/me', '/api/customers', '/api/orders/example', '/api/visits/example', '/api/dashboard/summary']) {
      const response = await app.inject({ method: 'GET', url });
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ code: 'UNAUTHORIZED', message: '请先登录' });
    }
  });

  it('非法输入返回 400，恶意写请求 Origin 返回 403', async () => {
    const invalid = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { username: '', password: '' } });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toMatchObject({ code: 'INVALID_INPUT' });

    const untrusted = await app.inject({
      method: 'POST', url: '/api/auth/login', headers: { origin: 'https://attacker.example' },
      payload: { username: 'admin', password: 'not-checked' },
    });
    expect(untrusted.statusCode).toBe(403);
    expect(untrusted.json()).toEqual({ code: 'FORBIDDEN', message: '请求来源不受信任' });
  });
});
