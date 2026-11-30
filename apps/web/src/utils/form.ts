import type { FormInstance } from 'antd';
import type { Dayjs } from 'dayjs';
import type { z, ZodTypeAny } from 'zod';
import { ApiError } from '../api/client';

export function nullIfEmpty(value: string | null | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function toDateOnly(value: Dayjs | null | undefined) {
  return value ? value.format('YYYY-MM-DD') : null;
}

export function toIso(value: Dayjs | null | undefined) {
  return value ? value.toISOString() : null;
}

export function validateWithSchema<T extends ZodTypeAny>(
  schema: T,
  values: unknown,
  form: FormInstance,
): z.infer<T> | null {
  const result = schema.safeParse(values);
  if (result.success) return result.data;
  form.setFields(
    result.error.issues.map((issue) => ({
      name: issue.path.length ? issue.path : [issue.path[0]],
      errors: [issue.message],
    })),
  );
  return null;
}

export function applyApiFieldErrors(form: FormInstance, error: unknown) {
  if (!(error instanceof ApiError) || !error.fieldErrors) return false;
  const fields = Object.entries(error.fieldErrors).map(([name, errors]) => ({ name, errors }));
  if (fields.length) form.setFields(fields);
  return fields.length > 0;
}

export function getErrorMessage(error: unknown) {
  return error instanceof Error ? error.message : '操作失败，请稍后重试';
}
