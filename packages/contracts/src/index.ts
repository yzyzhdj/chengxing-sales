import { z } from 'zod';

export const USER_ROLES = ['ADMIN', 'SALES'] as const;
export const USER_STATUSES = ['ACTIVE', 'DISABLED'] as const;
export const ORDER_STATUSES = ['PENDING', 'SIGNED', 'COMPLETED', 'CANCELLED'] as const;
export const CUSTOMER_LEVELS = ['A', 'B', 'C'] as const;
export const CUSTOMER_SOURCES = ['主动开发', '客户转介绍', '市场活动', '招投标信息', '合作伙伴', '其他'] as const;
export const VISIT_METHODS = ['上门拜访', '电话沟通', '视频会议', '微信沟通', '其他'] as const;
export const PURCHASE_ORDER_STATUSES = ['PENDING', 'PARTIAL', 'PAID', 'CANCELLED'] as const;
export const PAYMENT_METHODS = ['银行转账', '现金', '支票', '其他'] as const;

export type Role = (typeof USER_ROLES)[number];
export type UserStatus = (typeof USER_STATUSES)[number];
export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type CustomerLevel = (typeof CUSTOMER_LEVELS)[number];
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export const ROLE_LABELS: Record<Role, string> = { ADMIN: '管理员', SALES: '销售人员' };
export const USER_STATUS_LABELS: Record<UserStatus, string> = { ACTIVE: '正常', DISABLED: '已停用' };
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: '待签约',
  SIGNED: '已签约',
  COMPLETED: '已完成',
  CANCELLED: '已取消',
};

export const PURCHASE_STATUS_LABELS: Record<PurchaseOrderStatus, string> = {
  PENDING: '待付款',
  PARTIAL: '部分付款',
  PAID: '已完成',
  CANCELLED: '已取消',
};

const optionalText = (max: number) => z.string().trim().max(max).nullish();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, '日期格式应为 YYYY-MM-DD');
const optionalDate = dateOnly.nullish();

export const loginSchema = z.object({
  username: z.string().trim().min(1, '请输入用户名').max(50),
  password: z.string().min(1, '请输入密码').max(100),
});

export const changePasswordSchema = z.object({
  oldPassword: z.string().min(1, '请输入原密码'),
  newPassword: z.string().min(8, '新密码至少 8 位').max(72, '新密码不能超过 72 位'),
});

export const userCreateSchema = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9_]{3,30}$/, '用户名为 3-30 位字母、数字或下划线'),
  password: z.string().min(8, '密码至少 8 位').max(72, '密码不能超过 72 位'),
  name: z.string().trim().min(2, '请输入姓名').max(30),
  role: z.enum(USER_ROLES).default('SALES'),
  status: z.enum(USER_STATUSES).default('ACTIVE'),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).max(30).optional(),
  role: z.enum(USER_ROLES).optional(),
  status: z.enum(USER_STATUSES).optional(),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8, '密码至少 8 位').max(72, '密码不能超过 72 位'),
});

export const wecomBindSchema = z.object({
  wecomUserId: z
    .string()
    .trim()
    .max(64, '企业微信 UserID 不能超过 64 位')
    .regex(/^[A-Za-z0-9_.@-]*$/, '仅支持字母、数字及 _ . @ -')
    .nullable(),
});

export const customerInputSchema = z.object({
  code: z.string().trim().min(1, '请输入客户编号').max(50),
  name: z.string().trim().min(2, '请输入客户名称').max(100),
  industry: optionalText(50),
  region: optionalText(50),
  source: z.enum(CUSTOMER_SOURCES).nullish(),
  level: z.enum(CUSTOMER_LEVELS),
  contactName: z.string().trim().min(1, '请输入联系人').max(30),
  phone: z.string().trim().min(5, '请输入联系电话').max(30),
  address: optionalText(200),
  ownerId: z.string().cuid().nullish(),
  nextFollowUp: optionalDate,
  remark: optionalText(1000),
});

export const orderInputSchema = z.object({
  orderNo: z.string().trim().min(1, '请输入订单编号').max(50),
  customerId: z.string().cuid('请选择关联客户'),
  ownerId: z.string().cuid().nullish(),
  name: z.string().trim().min(2, '请输入订单或项目名称').max(150),
  amount: z.coerce.number().positive('订单金额必须大于 0').max(999999999999.99, '订单金额超出范围'),
  status: z.enum(ORDER_STATUSES),
  signDate: optionalDate,
  expectedDate: optionalDate,
  productSummary: optionalText(500),
  remark: optionalText(1000),
}).superRefine((value, context) => {
  if (['SIGNED', 'COMPLETED'].includes(value.status) && !value.signDate) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['signDate'], message: '已签约或已完成订单必须填写签约日期' });
  }
});

export const visitInputSchema = z.object({
  customerId: z.string().cuid('请选择关联客户'),
  ownerId: z.string().cuid().nullish(),
  visitAt: z.string().datetime({ offset: true, message: '请选择拜访时间' }),
  method: z.enum(VISIT_METHODS),
  contactName: z.string().trim().min(1, '请输入联系人').max(30),
  content: z.string().trim().min(2, '请输入拜访内容').max(2000),
  result: optionalText(1000),
  nextPlan: optionalText(1000),
  nextVisitAt: z.string().datetime({ offset: true }).nullish(),
});

export const supplierInputSchema = z.object({
  name: z.string().trim().min(2, '请输入供应商名称').max(100),
  contactName: optionalText(30),
  phone: optionalText(30),
  address: optionalText(200),
  remark: optionalText(1000),
});

export const purchaseOrderInputSchema = z.object({
  purchaseNo: z.string().trim().min(1, '请输入采购单号').max(50),
  supplierId: z.string().cuid('请选择供应商'),
  orderId: z.string().cuid().nullish(),
  ownerId: z.string().cuid().nullish(),
  amount: z.coerce.number().positive('采购金额必须大于 0').max(999999999999.99, '采购金额超出范围'),
  status: z.enum(PURCHASE_ORDER_STATUSES).default('PENDING'),
  expectedPayDate: optionalDate,
  actualPayDate: optionalDate,
  remark: optionalText(1000),
});

export const receiptInputSchema = z.object({
  amount: z.coerce.number().positive('收款金额必须大于 0').max(999999999999.99, '收款金额超出范围'),
  receivedAt: dateOnly,
  method: z.enum(PAYMENT_METHODS),
  remark: optionalText(1000),
});

export const paymentInputSchema = z.object({
  amount: z.coerce.number().positive('付款金额必须大于 0').max(999999999999.99, '付款金额超出范围'),
  paidAt: dateOnly,
  method: z.enum(PAYMENT_METHODS),
  remark: optionalText(1000),
});

export interface UserBrief {
  id: string;
  username: string;
  name: string;
  role: Role;
  status: UserStatus;
}

export interface SessionUser extends UserBrief {
  wecomUserId: string | null;
  lastLoginAt: string | null;
}

export interface CustomerDTO {
  id: string;
  code: string;
  name: string;
  industry: string | null;
  region: string | null;
  source: string | null;
  level: CustomerLevel;
  contactName: string;
  phone: string;
  address: string | null;
  ownerId: string;
  owner: UserBrief;
  nextFollowUp: string | null;
  remark: string | null;
  orderCount?: number;
  visitCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDTO {
  id: string;
  orderNo: string;
  customerId: string;
  customer: { id: string; code: string; name: string };
  ownerId: string;
  owner: UserBrief;
  name: string;
  amount: number;
  status: OrderStatus;
  signDate: string | null;
  expectedDate: string | null;
  productSummary: string | null;
  remark: string | null;
  costAmount: number;
  receivedAmount: number;
  grossProfit: number;
  grossMargin: number | null;
  receivable: number;
  createdAt: string;
  updatedAt: string;
}

export interface VisitDTO {
  id: string;
  customerId: string;
  customer: { id: string; code: string; name: string };
  ownerId: string;
  owner: UserBrief;
  visitAt: string;
  method: string;
  contactName: string;
  content: string;
  result: string | null;
  nextPlan: string | null;
  nextVisitAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerDetailDTO extends CustomerDTO {
  orders: OrderDTO[];
  visits: VisitDTO[];
}

export interface SupplierDTO {
  id: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  address: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReceiptDTO {
  id: string;
  orderId: string;
  amount: number;
  receivedAt: string;
  method: string;
  remark: string | null;
  createdById: string;
  createdAt: string;
}

export interface PaymentDTO {
  id: string;
  purchaseOrderId: string;
  amount: number;
  paidAt: string;
  method: string;
  remark: string | null;
  createdById: string;
  createdAt: string;
}

export interface PurchaseOrderDTO {
  id: string;
  purchaseNo: string;
  supplierId: string;
  supplier: { id: string; name: string };
  orderId: string | null;
  order: { id: string; orderNo: string; name: string } | null;
  ownerId: string;
  owner: UserBrief;
  amount: number;
  paidAmount: number;
  payable: number;
  status: PurchaseOrderStatus;
  expectedPayDate: string | null;
  actualPayDate: string | null;
  remark: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrderDetailDTO extends PurchaseOrderDTO {
  payments: PaymentDTO[];
}

export interface OrderDetailDTO extends OrderDTO {
  receipts: ReceiptDTO[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface FinanceSummary {
  receivableTotal: number;
  payableTotal: number;
  grossProfitTotal: number;
  grossMargin: number | null;
}

export interface DashboardDTO {
  metrics: {
    customerTotal: number;
    monthNewCustomers: number;
    monthOrderCount: number;
    monthSignedAmount: number;
    monthVisitCount: number;
  };
  trend: Array<{ month: string; signedAmount: number; orderCount: number }>;
  statusDistribution: Array<{ status: OrderStatus; count: number }>;
  recentVisits: VisitDTO[];
  followUps: CustomerDTO[];
  finance: FinanceSummary;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
}

export type CustomerInput = z.infer<typeof customerInputSchema>;
export type OrderInput = z.infer<typeof orderInputSchema>;
export type VisitInput = z.infer<typeof visitInputSchema>;
export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type WecomBindInput = z.infer<typeof wecomBindSchema>;
export type SupplierInput = z.infer<typeof supplierInputSchema>;
export type PurchaseOrderInput = z.infer<typeof purchaseOrderInputSchema>;
export type ReceiptInput = z.infer<typeof receiptInputSchema>;
export type PaymentInput = z.infer<typeof paymentInputSchema>;
