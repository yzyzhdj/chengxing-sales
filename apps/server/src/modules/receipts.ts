import type { FastifyInstance } from 'fastify';
import { receiptInputSchema } from '@chengxing/contracts';
import { notFound, parseInput } from '../lib/errors.js';
import { dateOnlyStart } from '../lib/dates.js';
import { requireUser } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { toReceiptDTO } from '../lib/serialize.js';
import { recomputeOrderReceived } from '../lib/finance.js';
import { validateOrderAccess } from '../lib/scope.js';
import { idParamSchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

export async function receiptRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);

  app.post('/api/orders/:id/receipts', async (request, reply) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    await validateOrderAccess(id, actor);
    const input = parseInput(receiptInputSchema, request.body);
    const created = await prisma.$transaction(async (tx) => {
      const receipt = await tx.receipt.create({
        data: {
          orderId: id,
          amount: input.amount.toFixed(2),
          receivedAt: dateOnlyStart(input.receivedAt),
          method: input.method,
          remark: input.remark,
          createdById: actor.id,
        },
      });
      await recomputeOrderReceived(tx, id);
      return receipt;
    });
    reply.code(201);
    return toReceiptDTO(created);
  });

  app.delete('/api/receipts/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const existing = await prisma.receipt.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw notFound('收款记录不存在');
    await validateOrderAccess(existing.orderId, actor);
    await prisma.$transaction(async (tx) => {
      await tx.receipt.update({ where: { id }, data: { deletedAt: new Date() } });
      await recomputeOrderReceived(tx, existing.orderId);
    });
    return { success: true };
  });
}
