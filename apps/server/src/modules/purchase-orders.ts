import type { FastifyInstance } from 'fastify';
import { PURCHASE_STATUS_LABELS, purchaseOrderInputSchema } from '@chengxing/contracts';
import { conflict, notFound, parseInput } from '../lib/errors.js';
import { dateOnlyStart } from '../lib/dates.js';
import { sendExcel } from '../lib/excel.js';
import { purchaseOrderAccessWhere, purchaseOrderWhere } from '../lib/filters.js';
import { requireUser } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { toPaymentDTO, toPurchaseOrderDTO } from '../lib/serialize.js';
import { recomputeOrderCost, recomputePurchasePaid } from '../lib/finance.js';
import { scopedOwnerId, validateOrderAccess, validateOwner, validateSupplierExists } from '../lib/scope.js';
import { idParamSchema, purchaseOrderFilterSchema, purchaseOrderListQuerySchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

const poInclude = {
  supplier: { select: { id: true, name: true } },
  order: { select: { id: true, orderNo: true, name: true } },
  owner: true,
} as const;
const poDetailInclude = {
  ...poInclude,
  payments: { where: { deletedAt: null }, orderBy: { paidAt: 'desc' } },
} as const;
const updateSchema = purchaseOrderInputSchema.partial();

const poWriteData = (input: ReturnType<typeof purchaseOrderInputSchema.parse>, ownerId: string) => ({
  purchaseNo: input.purchaseNo,
  supplierId: input.supplierId,
  orderId: input.orderId ?? null,
  amount: input.amount.toFixed(2),
  expectedPayDate: input.expectedPayDate ? dateOnlyStart(input.expectedPayDate) : null,
  actualPayDate: input.actualPayDate ? dateOnlyStart(input.actualPayDate) : null,
  remark: input.remark,
  ownerId,
});

export async function purchaseOrderRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);

  app.get('/api/purchase-orders/export', async (request, reply) => {
    const actor = requireUser(request);
    const filter = parseInput(purchaseOrderFilterSchema, request.query);
    const orders = await prisma.purchaseOrder.findMany({
      where: purchaseOrderWhere(actor, filter), include: poInclude, orderBy: { createdAt: 'desc' }, take: 10_000,
    });
    return sendExcel(reply, {
      sheetName: '采购订单', filename: '采购订单.xlsx', fallbackFilename: 'purchase-orders.xlsx',
      columns: [
        { key: 'purchaseNo', header: '采购单号', width: 20 }, { key: 'supplier', header: '供应商', width: 32 },
        { key: 'order', header: '关联销售订单', width: 32 }, { key: 'owner', header: '负责人', width: 16 },
        { key: 'amount', header: '采购金额（元）', width: 20 }, { key: 'paidAmount', header: '已付金额（元）', width: 20 },
        { key: 'payable', header: '应付金额（元）', width: 20 }, { key: 'status', header: '状态', width: 14 },
        { key: 'expectedPayDate', header: '预计付款日期', width: 18 }, { key: 'actualPayDate', header: '实际付款日期', width: 18 },
        { key: 'remark', header: '备注', width: 36 }, { key: 'createdAt', header: '创建时间', width: 22 },
      ],
      rows: orders.map((item) => {
        const amount = Number(item.amount);
        const paid = Number(item.paidAmount);
        return {
          purchaseNo: item.purchaseNo, supplier: item.supplier.name,
          order: item.order ? `${item.order.orderNo} ${item.order.name}` : '',
          owner: item.owner.name, amount, paidAmount: paid, payable: Math.round((amount - paid) * 100) / 100,
          status: PURCHASE_STATUS_LABELS[item.status], expectedPayDate: item.expectedPayDate,
          actualPayDate: item.actualPayDate, remark: item.remark, createdAt: item.createdAt,
        };
      }),
      dateColumns: ['expectedPayDate', 'actualPayDate'], dateTimeColumns: ['createdAt'],
      amountColumns: ['amount', 'paidAmount', 'payable'],
    });
  });

  app.get('/api/purchase-orders', async (request) => {
    const actor = requireUser(request);
    const { page, pageSize, ...filter } = parseInput(purchaseOrderListQuerySchema, request.query);
    const where = purchaseOrderWhere(actor, filter);
    const [total, items] = await prisma.$transaction([
      prisma.purchaseOrder.count({ where }),
      prisma.purchaseOrder.findMany({ where, include: poInclude, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: items.map(toPurchaseOrderDTO), total, page, pageSize };
  });

  app.get('/api/purchase-orders/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const po = await prisma.purchaseOrder.findFirst({
      where: { id, deletedAt: null, ...purchaseOrderAccessWhere(actor) }, include: poDetailInclude,
    });
    if (!po) throw notFound('采购订单不存在');
    return { ...toPurchaseOrderDTO(po), payments: po.payments.map(toPaymentDTO) };
  });

  app.post('/api/purchase-orders', async (request, reply) => {
    const actor = requireUser(request);
    const input = parseInput(purchaseOrderInputSchema, request.body);
    const ownerId = scopedOwnerId(actor, input.ownerId ?? undefined);
    await validateOwner(ownerId);
    await validateSupplierExists(input.supplierId);
    if (input.orderId) await validateOrderAccess(input.orderId, actor);
    const duplicate = await prisma.purchaseOrder.findUnique({ where: { purchaseNo: input.purchaseNo }, select: { id: true } });
    if (duplicate) throw conflict('采购单号已存在', 'DUPLICATE_PURCHASE_NO');
    const data = poWriteData(input, ownerId);
    const created = await prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.create({ data, include: poInclude });
      if (data.orderId) await recomputeOrderCost(tx, data.orderId);
      await recomputePurchasePaid(tx, po.id);
      return po;
    });
    reply.code(201);
    return toPurchaseOrderDTO(created);
  });

  app.patch('/api/purchase-orders/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const input = parseInput(updateSchema, request.body);
    const scope = actor.role === 'SALES' ? { ownerId: actor.id } : {};
    const existing = await prisma.purchaseOrder.findFirst({
      where: { id, deletedAt: null, ...scope },
      select: { id: true, purchaseNo: true, supplierId: true, orderId: true, amount: true, expectedPayDate: true, actualPayDate: true, remark: true, ownerId: true },
    });
    if (!existing) throw notFound('采购订单不存在');

    const supplierId = input.supplierId ?? existing.supplierId;
    if (supplierId !== existing.supplierId) await validateSupplierExists(supplierId);
    const orderId = input.orderId === undefined ? existing.orderId : (input.orderId ?? null);
    if (orderId !== existing.orderId && orderId) await validateOrderAccess(orderId, actor);
    if (input.purchaseNo && input.purchaseNo !== existing.purchaseNo) {
      const duplicate = await prisma.purchaseOrder.findUnique({ where: { purchaseNo: input.purchaseNo }, select: { id: true } });
      if (duplicate) throw conflict('采购单号已存在', 'DUPLICATE_PURCHASE_NO');
    }

    // 负责人：ADMIN 可改派（input.ownerId）；SALES 强制保留本人。
    // scopedOwnerId 对 SALES 恒返回 actor.id，而 existing 已按 ownerId 限制，故 actor.id === existing.ownerId，不会发生归属窃取。
    const ownerId = scopedOwnerId(actor, input.ownerId ?? undefined);
    if (ownerId !== existing.ownerId) await validateOwner(ownerId);

    const data = {
      purchaseNo: input.purchaseNo ?? existing.purchaseNo,
      supplierId,
      orderId,
      ownerId,
      amount: input.amount !== undefined ? input.amount.toFixed(2) : existing.amount,
      expectedPayDate: input.expectedPayDate !== undefined
        ? (input.expectedPayDate ? dateOnlyStart(input.expectedPayDate) : null)
        : existing.expectedPayDate,
      actualPayDate: input.actualPayDate !== undefined
        ? (input.actualPayDate ? dateOnlyStart(input.actualPayDate) : null)
        : existing.actualPayDate,
      remark: input.remark !== undefined ? input.remark : existing.remark,
    };

    const updated = await prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.update({ where: { id }, data, include: poInclude });
      if (existing.orderId) await recomputeOrderCost(tx, existing.orderId);
      if (orderId && orderId !== existing.orderId) await recomputeOrderCost(tx, orderId);
      await recomputePurchasePaid(tx, id);
      return po;
    });
    return toPurchaseOrderDTO(updated);
  });

  app.delete('/api/purchase-orders/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const existing = await prisma.purchaseOrder.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) },
      select: { id: true, orderId: true },
    });
    if (!existing) throw notFound('采购订单不存在');
    await prisma.$transaction(async (tx) => {
      await tx.purchaseOrder.update({ where: { id }, data: { deletedAt: new Date() } });
      if (existing.orderId) await recomputeOrderCost(tx, existing.orderId);
    });
    return { success: true };
  });
}
