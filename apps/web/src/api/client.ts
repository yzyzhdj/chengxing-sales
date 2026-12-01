import type { ApiErrorBody } from '@chengxing/contracts';

export const UNAUTHORIZED_EVENT = 'chengxing:unauthorized';

export class ApiError extends Error {
  code: string;
  status: number;
  fieldErrors?: Record<string, string[]>;

  constructor(code: string, message: string, status: number, fieldErrors?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type QueryValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryValue | QueryValue[]>;

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown;
  skipUnauthorizedHandler?: boolean;
};

export function buildQuery(params: QueryParams = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, rawValue]) => {
    const values = Array.isArray(rawValue) ? rawValue : [rawValue];
    values.forEach((value) => {
      if (value !== undefined && value !== null && value !== '') {
        search.append(key, String(value));
      }
    });
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

function notifyUnauthorized() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
  }
}

async function performFetch(path: string, init: RequestInit) {
  try {
    return await fetch(`/api${path}`, { ...init, credentials: 'include' });
  } catch {
    throw new ApiError('NETWORK_ERROR', '网络连接失败，请检查网络后重试', 0);
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

async function ensureSuccess(response: Response, skipUnauthorizedHandler = false) {
  if (response.ok) return;
  if (response.status === 401 && !skipUnauthorizedHandler) notifyUnauthorized();
  const body = await readBody(response);
  const errorBody = typeof body === 'object' && body !== null ? (body as Partial<ApiErrorBody>) : {};
  throw new ApiError(
    errorBody.code || (response.status === 401 ? 'UNAUTHORIZED' : 'REQUEST_FAILED'),
    errorBody.message || `请求失败（${response.status}）`,
    response.status,
    errorBody.fieldErrors,
  );
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipUnauthorizedHandler, ...init } = options;
  const headers = new Headers(init.headers);
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  const response = await performFetch(path, {
    ...init,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  await ensureSuccess(response, skipUnauthorizedHandler);
  return (await readBody(response)) as T;
}

const exportNames: Record<string, string> = {
  customers: '客户列表',
  orders: '订单列表',
  visits: '拜访列表',
  'purchase-orders': '采购订单',
};

function getFilename(response: Response, resource: string) {
  const disposition = response.headers.get('Content-Disposition') || '';
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match) {
    try {
      return decodeURIComponent(utf8Match[1].replace(/^"|"$/g, ''));
    } catch {
      // 使用下方的中文默认文件名。
    }
  }
  const normalMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (normalMatch) return normalMatch[1];
  const date = new Date().toISOString().slice(0, 10).replaceAll('-', '');
  return `${exportNames[resource] || '数据导出'}_${date}.xlsx`;
}

export async function downloadExport(resource: 'customers' | 'orders' | 'visits' | 'purchase-orders', params: QueryParams = {}) {
  const response = await performFetch(`/${resource}/export${buildQuery(params)}`, { method: 'GET' });
  await ensureSuccess(response);
  const blob = await response.blob();
  if (!blob.size) throw new ApiError('EMPTY_EXPORT', '导出文件为空，请重试', response.status);
  const filename = getFilename(response, resource);
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
  return filename;
}
