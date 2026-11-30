import type { Prisma } from '@prisma/client';
import type { SessionUser } from '@chengxing/contracts';
import { dateOnlyEndExclusive, dateOnlyStart, shanghaiDayEndExclusive, shanghaiDayStart } from './dates.js';
import { listOwnerId } from './scope.js';
import type { CustomerFilter, OrderFilter, VisitFilter } from './validation.js';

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
