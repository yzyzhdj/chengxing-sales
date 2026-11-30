import type { Customer, SalesOrder, User, Visit } from '@prisma/client';
import type { CustomerDTO, OrderDTO, SessionUser, UserBrief, VisitDTO } from '@chengxing/contracts';

const iso = (date: Date) => date.toISOString();
const day = (date: Date | null) => date ? date.toISOString().slice(0, 10) : null;

export function toUserBrief(user: User): UserBrief {
  return { id: user.id, username: user.username, name: user.name, role: user.role, status: user.status };
}

export function toSessionUser(user: User): SessionUser {
  return { ...toUserBrief(user), lastLoginAt: user.lastLoginAt ? iso(user.lastLoginAt) : null };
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
