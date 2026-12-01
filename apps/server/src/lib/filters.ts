import type { Prisma } from '@prisma/client';
import type { SessionUser } from '@chengxing/contracts';
import { dateOnlyEndExclusive, dateOnlyStart, shanghaiDayEndExclusive, shanghaiDayStart } from './dates.js';
import { listOwnerId } from './scope.js';
import type { CustomerFilter, OrderFilter, PurchaseOrderFilter, VisitFilter } from './validation.js';

export function customerWhere(user: SessionUser, filter: CustomerFilter): Prisma.CustomerWhereInput {
  return {
    deletedAt: null,
    ownerId: listOwnerId(user, filter.ownerId),
    level: filter.level,
    source: filter.source,
    ...(filter.keyword ? { OR: [
      { code: { contains: filter.keyword, mode: 'insensitive' } },
      { name: { contains: filter.keyword, mode: 'insensitive' } },
      { contactName: { contains: filter.keyword, mode: 'insensitive' } },
      { phone: { contains: filter.keyword, mode: 'insensitive' } },
    ] } : {}),
  };
}

export function orderWhere(user: SessionUser, filter: OrderFilter): Prisma.SalesOrderWhereInput {
  return {
    deletedAt: null,
    ownerId: listOwnerId(user, filter.ownerId),
    customerId: filter.customerId,
    status: filter.status,
    ...(filter.startDate || filter.endDate ? { signDate: {
      ...(filter.startDate ? { gte: dateOnlyStart(filter.startDate) } : {}),
      ...(filter.endDate ? { lt: dateOnlyEndExclusive(filter.endDate) } : {}),
    } } : {}),
    ...(filter.keyword ? { OR: [
      { orderNo: { contains: filter.keyword, mode: 'insensitive' } },
      { name: { contains: filter.keyword, mode: 'insensitive' } },
      { customer: { name: { contains: filter.keyword, mode: 'insensitive' } } },
      { customer: { code: { contains: filter.keyword, mode: 'insensitive' } } },
    ] } : {}),
  };
}

export function visitWhere(user: SessionUser, filter: VisitFilter): Prisma.VisitWhereInput {
  return {
    deletedAt: null,
    ownerId: listOwnerId(user, filter.ownerId),
    customerId: filter.customerId,
    method: filter.method,
    ...(filter.startDate || filter.endDate ? { visitAt: {
      ...(filter.startDate ? { gte: shanghaiDayStart(filter.startDate) } : {}),
      ...(filter.endDate ? { lt: shanghaiDayEndExclusive(filter.endDate) } : {}),
    } } : {}),
    ...(filter.keyword ? { OR: [
      { content: { contains: filter.keyword, mode: 'insensitive' } },
      { contactName: { contains: filter.keyword, mode: 'insensitive' } },
      { customer: { name: { contains: filter.keyword, mode: 'insensitive' } } },
      { customer: { code: { contains: filter.keyword, mode: 'insensitive' } } },
    ] } : {}),
  };
}

export function supplierWhere(filter: { keyword?: string }): Prisma.SupplierWhereInput {
  return {
    deletedAt: null,
    ...(filter.keyword ? { OR: [
      { name: { contains: filter.keyword, mode: 'insensitive' } },
      { contactName: { contains: filter.keyword, mode: 'insensitive' } },
      { phone: { contains: filter.keyword, mode: 'insensitive' } },
    ] } : {}),
  };
}

/** 采购单访问权限谓词（FR-2）：
 *  - SALES：可见本人负责的采购单，或关联销售订单归本人的采购单。
 *  - ADMIN：可见全部；若传了 requestedOwnerId 则按负责人过滤。
 *  不含 deletedAt，由调用方按需叠加。 */
export function purchaseOrderAccessWhere(user: SessionUser, requestedOwnerId?: string): Prisma.PurchaseOrderWhereInput {
  if (user.role === 'SALES') {
    return { OR: [{ ownerId: user.id }, { order: { ownerId: user.id } }] };
  }
  return requestedOwnerId ? { ownerId: requestedOwnerId } : {};
}

export function purchaseOrderWhere(user: SessionUser, filter: PurchaseOrderFilter): Prisma.PurchaseOrderWhereInput {
  return {
    deletedAt: null,
    ...purchaseOrderAccessWhere(user, filter.ownerId),
    supplierId: filter.supplierId,
    orderId: filter.orderId,
    status: filter.status,
    ...(filter.startDate || filter.endDate ? { createdAt: {
      ...(filter.startDate ? { gte: dateOnlyStart(filter.startDate) } : {}),
      ...(filter.endDate ? { lt: dateOnlyEndExclusive(filter.endDate) } : {}),
    } } : {}),
    ...(filter.keyword ? { OR: [
      { purchaseNo: { contains: filter.keyword, mode: 'insensitive' } },
      { supplier: { name: { contains: filter.keyword, mode: 'insensitive' } } },
      { order: { orderNo: { contains: filter.keyword, mode: 'insensitive' } } },
      { order: { name: { contains: filter.keyword, mode: 'insensitive' } } },
    ] } : {}),
  };
}
