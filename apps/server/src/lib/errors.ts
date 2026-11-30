import { ZodError, type z, type ZodTypeAny } from 'zod';

export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export function parseInput<S extends ZodTypeAny>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (result.success) return result.data;
  throw validationError(result.error);
}

export function validationError(error: ZodError): ApiError {
  const fieldErrors = error.flatten().fieldErrors as Record<string, string[]>;
  const first = error.issues[0];
  return new ApiError(400, 'INVALID_INPUT', first?.message ?? '请求参数不正确', fieldErrors);
}

export const badRequest = (message: string, code = 'BAD_REQUEST') => new ApiError(400, code, message);
export const unauthorized = (message = '请先登录') => new ApiError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = '没有操作权限') => new ApiError(403, 'FORBIDDEN', message);
export const notFound = (message = '记录不存在') => new ApiError(404, 'NOT_FOUND', message);
export const conflict = (message: string, code = 'CONFLICT') => new ApiError(409, code, message);
