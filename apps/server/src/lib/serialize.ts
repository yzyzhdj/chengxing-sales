import type { Customer, Payment, PurchaseOrder, Receipt, SalesOrder, Supplier, User, Visit } from '@prisma/client';
import type { CustomerDTO, OrderDTO, PaymentDTO, PurchaseOrderDTO, ReceiptDTO, SessionUser, SupplierDTO, UserBrief, VisitDTO } from '@chengxing/contracts';

const iso = (date: Date) => date.toISOString();
const day = (date: Date | null) => date ? date.toISOString().slice(0, 10) : null;
export const round2 = (n: number) => Math.round(n * 100) / 100;

export function toUserBrief(user: User): UserBrief {
  return { id: user.id, username: user.username, name: user.name, role: user.role, status: user.status };
}

export function toSessionUser(user: User): SessionUser {
  return { ...toUserBrief(user), wecomUserId: user.wecomUserId ?? null, lastLoginAt: user.lastLoginAt ? iso(user.lastLoginAt) : null };
}

type CustomerRecord = Customer & { owner: User; _count?: { orders: number; visits: number } };
type OrderRecord = SalesOrder & { owner: User; customer: Pick<Customer, 'id' | 'code' | 'name'> };
type VisitRecord = Visit & { owner: User; customer: Pick<Customer, 'id' | 'code' | 'name'> };

export function toCustomerDTO(customer: CustomerRecord): CustomerDTO {
  return {
    id: customer.id,
    code: customer.code,
    name: customer.name,
    industry: customer.industry,
    region: customer.region,
    source: customer.source,
    level: customer.level,
    contactName: customer.contactName,
    phone: customer.phone,
    address: customer.address,
    ownerId: customer.ownerId,
    owner: toUserBrief(customer.owner),
    nextFollowUp: day(customer.nextFollowUp),
    remark: customer.remark,
    ...(customer._count ? { orderCount: customer._count.orders, visitCount: customer._count.visits } : {}),
    createdAt: iso(customer.createdAt),
    updatedAt: iso(customer.updatedAt),
  };
}

export function toOrderDTO(order: OrderRecord): OrderDTO {
  return {
    id: order.id,
    orderNo: order.orderNo,
    customerId: order.customerId,
    customer: { id: order.customer.id, code: order.customer.code, name: order.customer.name },
    ownerId: order.ownerId,
    owner: toUserBrief(order.owner),
    name: order.name,
    amount: Number(order.amount),
    status: order.status,
    signDate: day(order.signDate),
    expectedDate: day(order.expectedDate),
    productSummary: order.productSummary,
    remark: order.remark,
    costAmount: Number(order.costAmount),
    receivedAmount: Number(order.receivedAmount),
    grossProfit: round2(Number(order.amount) - Number(order.costAmount)),
    grossMargin: Number(order.amount) > 0 ? round2((Number(order.amount) - Number(order.costAmount)) / Number(order.amount)) : null,
    receivable: round2(Number(order.amount) - Number(order.receivedAmount)),
    createdAt: iso(order.createdAt),
    updatedAt: iso(order.updatedAt),
  };
}

export function toVisitDTO(visit: VisitRecord): VisitDTO {
  return {
    id: visit.id,
    customerId: visit.customerId,
    customer: { id: visit.customer.id, code: visit.customer.code, name: visit.customer.name },
    ownerId: visit.ownerId,
    owner: toUserBrief(visit.owner),
    visitAt: iso(visit.visitAt),
    method: visit.method,
    contactName: visit.contactName,
    content: visit.content,
    result: visit.result,
    nextPlan: visit.nextPlan,
    nextVisitAt: visit.nextVisitAt ? iso(visit.nextVisitAt) : null,
    createdAt: iso(visit.createdAt),
    updatedAt: iso(visit.updatedAt),
  };
}

export function toSupplierDTO(s: Supplier): SupplierDTO {
  return {
    id: s.id,
    name: s.name,
    contactName: s.contactName,
    phone: s.phone,
    address: s.address,
    remark: s.remark,
    createdAt: iso(s.createdAt),
    updatedAt: iso(s.updatedAt),
  };
}

export function toReceiptDTO(r: Receipt): ReceiptDTO {
  return {
    id: r.id,
    orderId: r.orderId,
    amount: Number(r.amount),
    receivedAt: day(r.receivedAt) as string,
    method: r.method,
    remark: r.remark,
    createdById: r.createdById,
    createdAt: iso(r.createdAt),
  };
}

export function toPaymentDTO(p: Payment): PaymentDTO {
  return {
    id: p.id,
    purchaseOrderId: p.purchaseOrderId,
    amount: Number(p.amount),
    paidAt: day(p.paidAt) as string,
    method: p.method,
    remark: p.remark,
    createdById: p.createdById,
    createdAt: iso(p.createdAt),
  };
}

type PurchaseOrderRecord = PurchaseOrder & {
  supplier: Pick<Supplier, 'id' | 'name'>;
  order: Pick<SalesOrder, 'id' | 'orderNo' | 'name'> | null;
  owner: User;
};

export function toPurchaseOrderDTO(po: PurchaseOrderRecord): PurchaseOrderDTO {
  const amount = Number(po.amount);
  const paid = Number(po.paidAmount);
  return {
    id: po.id,
    purchaseNo: po.purchaseNo,
    supplierId: po.supplierId,
    supplier: { id: po.supplier.id, name: po.supplier.name },
    orderId: po.orderId,
    order: po.order ? { id: po.order.id, orderNo: po.order.orderNo, name: po.order.name } : null,
    ownerId: po.ownerId,
    owner: toUserBrief(po.owner),
    amount,
    paidAmount: paid,
    payable: round2(amount - paid),
    status: po.status,
    expectedPayDate: day(po.expectedPayDate),
    actualPayDate: day(po.actualPayDate),
    remark: po.remark,
    createdAt: iso(po.createdAt),
    updatedAt: iso(po.updatedAt),
  };
}
