import { z } from 'zod';
import {
  CUSTOMER_LEVELS,
  CUSTOMER_SOURCES,
  ORDER_STATUSES,
  PURCHASE_ORDER_STATUSES,
  USER_ROLES,
  USER_STATUSES,
  VISIT_METHODS,
} from '@chengxing/contracts';

const optionalKeyword = z.preprocess(
  (value) => value === '' ? undefined : value,
  z.string().trim().max(100, '关键字不能超过 100 字').optional(),
);
const optionalId = z.preprocess(
  (value) => value === '' ? undefined : value,
  z.string().cuid('负责人 ID 无效').optional(),
);
const optionalCustomerId = z.preprocess(
  (value) => value === '' ? undefined : value,
  z.string().cuid('客户 ID 无效').optional(),
);
const optionalOrderId = z.preprocess(
  (value) => value === '' ? undefined : value,
  z.string().cuid('订单 ID 无效').optional(),
);
const optionalSupplierId = z.preprocess(
  (value) => value === '' ? undefined : value,
  z.string().cuid('供应商 ID 无效').optional(),
);
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式应为 YYYY-MM-DD');

const withDateRange = <T extends z.ZodRawShape>(shape: T) => z.object(shape).superRefine((value, context) => {
  const range = value as { startDate?: string; endDate?: string };
  if (range.startDate && range.endDate && range.startDate > range.endDate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: '结束日期不能早于开始日期' });
  }
});

export const paginationShape = {
  page: z.coerce.number().int('页码必须为整数').min(1, '页码至少为 1').default(1),
  pageSize: z.coerce.number().int('每页数量必须为整数').min(1, '每页至少 1 条').max(100, '每页最多 100 条').default(10),
};

export const userListQuerySchema = z.object({
  ...paginationShape,
  keyword: optionalKeyword,
  status: z.enum(USER_STATUSES).optional(),
  role: z.enum(USER_ROLES).optional(),
});

export const customerFilterSchema = z.object({
  keyword: optionalKeyword,
  level: z.enum(CUSTOMER_LEVELS).optional(),
  source: z.enum(CUSTOMER_SOURCES).optional(),
  ownerId: optionalId,
});

export const customerListQuerySchema = customerFilterSchema.extend(paginationShape);

export const orderFilterSchema = withDateRange({
  keyword: optionalKeyword,
  status: z.enum(ORDER_STATUSES).optional(),
  customerId: optionalCustomerId,
  ownerId: optionalId,
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
});

export const orderListQuerySchema = z.object({
  ...paginationShape,
  keyword: optionalKeyword,
  status: z.enum(ORDER_STATUSES).optional(),
  customerId: optionalCustomerId,
  ownerId: optionalId,
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
}).superRefine((value, context) => {
  if (value.startDate && value.endDate && value.startDate > value.endDate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: '结束日期不能早于开始日期' });
  }
});

export const visitFilterSchema = withDateRange({
  keyword: optionalKeyword,
  customerId: optionalCustomerId,
  ownerId: optionalId,
  method: z.enum(VISIT_METHODS).optional(),
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
});

export const visitListQuerySchema = z.object({
  ...paginationShape,
  keyword: optionalKeyword,
  customerId: optionalCustomerId,
  ownerId: optionalId,
  method: z.enum(VISIT_METHODS).optional(),
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
}).superRefine((value, context) => {
  if (value.startDate && value.endDate && value.startDate > value.endDate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: '结束日期不能早于开始日期' });
  }
});

export const supplierListQuerySchema = z.object({
  ...paginationShape,
  keyword: optionalKeyword,
});

export const purchaseOrderFilterSchema = withDateRange({
  keyword: optionalKeyword,
  supplierId: optionalSupplierId,
  orderId: optionalOrderId,
  status: z.enum(PURCHASE_ORDER_STATUSES).optional(),
  ownerId: optionalId,
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
});

export const purchaseOrderListQuerySchema = z.object({
  ...paginationShape,
  keyword: optionalKeyword,
  supplierId: optionalSupplierId,
  orderId: optionalOrderId,
  status: z.enum(PURCHASE_ORDER_STATUSES).optional(),
  ownerId: optionalId,
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
}).superRefine((value, context) => {
  if (value.startDate && value.endDate && value.startDate > value.endDate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['endDate'], message: '结束日期不能早于开始日期' });
  }
});

export const dashboardQuerySchema = z.object({
  ownerId: optionalId,
  period: z.enum(['month', 'all']).default('all'),
});
export const idParamSchema = z.object({ id: z.string().trim().min(1).max(50) });

export type Pagination = { page: number; pageSize: number };
export type CustomerFilter = z.infer<typeof customerFilterSchema>;
export type OrderFilter = z.infer<typeof orderFilterSchema>;
export type VisitFilter = z.infer<typeof visitFilterSchema>;
export type PurchaseOrderFilter = z.infer<typeof purchaseOrderFilterSchema>;
