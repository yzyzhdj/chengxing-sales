import type { SessionUser } from '@chengxing/contracts';
import { badRequest, notFound } from './errors.js';
import { prisma } from './prisma.js';

export function scopedOwnerId(user: SessionUser, requestedOwnerId?: string): string {
  return user.role === 'ADMIN' ? requestedOwnerId ?? user.id : user.id;
}

export function listOwnerId(user: SessionUser, requestedOwnerId?: string): string | undefined {
  return user.role === 'SALES' ? user.id : requestedOwnerId;
}

export async function validateOwner(ownerId: string): Promise<void> {
  const owner = await prisma.user.findFirst({ where: { id: ownerId, status: 'ACTIVE' }, select: { id: true } });
  if (!owner) throw badRequest('负责人不存在或已停用', 'INVALID_OWNER');
}

export async function validateCustomerAccess(customerId: string, user: SessionUser): Promise<void> {
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, deletedAt: null, ...(user.role === 'SALES' ? { ownerId: user.id } : {}) },
    select: { id: true },
  });
  if (!customer) {
    if (user.role === 'SALES') throw notFound('客户不存在');
    throw badRequest('关联客户不存在或已删除', 'INVALID_CUSTOMER');
  }
}

export async function validateSupplierExists(supplierId: string): Promise<void> {
  const supplier = await prisma.supplier.findFirst({ where: { id: supplierId, deletedAt: null }, select: { id: true } });
  if (!supplier) throw badRequest('关联供应商不存在或已删除', 'INVALID_SUPPLIER');
}

export async function validateOrderAccess(orderId: string, user: SessionUser): Promise<void> {
  const order = await prisma.salesOrder.findFirst({
    where: { id: orderId, deletedAt: null, ...(user.role === 'SALES' ? { ownerId: user.id } : {}) },
    select: { id: true },
  });
  if (!order) {
    if (user.role === 'SALES') throw notFound('订单不存在');
    throw badRequest('关联订单不存在或已删除', 'INVALID_ORDER');
  }
}
