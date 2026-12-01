import type { FastifyInstance } from 'fastify';
import { paymentInputSchema } from '@chengxing/contracts';
import { notFound, parseInput } from '../lib/errors.js';
import { dateOnlyStart } from '../lib/dates.js';
import { requireUser } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { purchaseOrderAccessWhere } from '../lib/filters.js';
import { toPaymentDTO } from '../lib/serialize.js';
import { recomputePurchasePaid } from '../lib/finance.js';
import { idParamSchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

export async function paymentRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);

  app.post('/api/purchase-orders/:id/payments', async (request, reply) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const po = await prisma.purchaseOrder.findFirst({
      where: { id, deletedAt: null, ...purchaseOrderAccessWhere(actor) }, select: { id: true },
    });
    if (!po) throw notFound('采购订单不存在');
    const input = parseInput(paymentInputSchema, request.body);
    const created = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          purchaseOrderId: id,
          amount: input.amount.toFixed(2),
          paidAt: dateOnlyStart(input.paidAt),
          method: input.method,
          remark: input.remark,
          createdById: actor.id,
        },
      });
      await recomputePurchasePaid(tx, id);
      return payment;
    });
    reply.code(201);
    return toPaymentDTO(created);
  });

  app.delete('/api/payments/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const existing = await prisma.payment.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw notFound('付款记录不存在');
    const po = await prisma.purchaseOrder.findFirst({
      where: { id: existing.purchaseOrderId, deletedAt: null, ...purchaseOrderAccessWhere(actor) }, select: { id: true },
    });
    if (!po) throw notFound('采购订单不存在');
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({ where: { id }, data: { deletedAt: new Date() } });
      await recomputePurchasePaid(tx, existing.purchaseOrderId);
    });
    return { success: true };
  });
}
