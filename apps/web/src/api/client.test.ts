import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, UNAUTHORIZED_EVENT } from './client';

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('API 客户端', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('携带 Cookie 并序列化 JSON 请求', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ user: { id: 'u1', name: '管理员' } }));
    const result = await apiFetch<{ user: { id: string; name: string } }>('/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'secret' },
      skipUnauthorizedHandler: true,
    });

    expect(result.user.name).toBe('管理员');
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/login');
    expect(init.credentials).toBe('include');
    expect(init.body).toBe(JSON.stringify({ username: 'admin', password: 'secret' }));
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json');
  });

  it('保留服务端错误码和字段错误', async () => {
    fetchMock.mockResolvedValue(jsonResponse({
      code: 'VALIDATION_ERROR',
      message: '提交内容有误',
      fieldErrors: { name: ['客户名称已存在'] },
    }, 422));

    await expect(apiFetch('/customers', { method: 'POST', body: {} })).rejects.toMatchObject({
      code: 'VALIDATION_ERROR',
      message: '提交内容有误',
      status: 422,
      fieldErrors: { name: ['客户名称已存在'] },
    });
  });

  it('401 时广播会话失效事件', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ code: 'UNAUTHORIZED', message: '登录已失效' }, 401));
    const listener = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, listener);

    await expect(apiFetch('/customers')).rejects.toMatchObject({ status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener(UNAUTHORIZED_EVENT, listener);
  });
});
