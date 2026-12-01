import type { FastifyInstance } from 'fastify';
import { ORDER_STATUS_LABELS, orderInputSchema } from '@chengxing/contracts';
import { conflict, notFound, parseInput } from '../lib/errors.js';
import { dateOnlyStart } from '../lib/dates.js';
import { sendExcel } from '../lib/excel.js';
import { orderWhere } from '../lib/filters.js';
import { requireUser } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { toOrderDTO, toReceiptDTO } from '../lib/serialize.js';
import { scopedOwnerId, validateCustomerAccess, validateOwner } from '../lib/scope.js';
import { idParamSchema, orderFilterSchema, orderListQuerySchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

const include = { owner: true, customer: { select: { id: true, code: true, name: true } } } as const;
const detailInclude = { ...include, receipts: { where: { deletedAt: null }, orderBy: { receivedAt: 'desc' } } } as const;
const updateSchema = orderInputSchema.innerType().partial();
const day = (value: Date | null) => value ? value.toISOString().slice(0, 10) : null;
const writeData = (input: ReturnType<typeof orderInputSchema.parse>, ownerId: string) => ({
  orderNo: input.orderNo,
  customerId: input.customerId,
  ownerId,
  name: input.name,
  amount: input.amount.toFixed(2),
  status: input.status,
  signDate: input.signDate ? dateOnlyStart(input.signDate) : null,
  expectedDate: input.expectedDate ? dateOnlyStart(input.expectedDate) : null,
  productSummary: input.productSummary,
  remark: input.remark,
});

export async function orderRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);

  app.get('/api/orders/export', async (request, reply) => {
    const actor = requireUser(request);
    const filter = parseInput(orderFilterSchema, request.query);
    const orders = await prisma.salesOrder.findMany({ where: orderWhere(actor, filter), include, orderBy: { createdAt: 'desc' }, take: 10_000 });
    return sendExcel(reply, {
      sheetName: '订单列表', filename: '销售订单.xlsx', fallbackFilename: 'orders.xlsx',
      columns: [
        { key: 'orderNo', header: '订单编号', width: 20 }, { key: 'name', header: '订单/项目名称', width: 38 },
        { key: 'customer', header: '客户名称', width: 32 }, { key: 'owner', header: '负责人', width: 16 },
        { key: 'amount', header: '订单金额（元）', width: 20 },
        { key: 'costAmount', header: '成本（元）', width: 18 }, { key: 'grossProfit', header: '毛利（元）', width: 18 },
        { key: 'grossMargin', header: '毛利率', width: 12 }, { key: 'receivedAmount', header: '已收（元）', width: 18 },
        { key: 'receivable', header: '应收（元）', width: 18 }, { key: 'status', header: '订单状态', width: 14 },
        { key: 'signDate', header: '签约日期', width: 16 }, { key: 'expectedDate', header: '预计交付日期', width: 18 },
        { key: 'productSummary', header: '产品/服务摘要', width: 42 }, { key: 'remark', header: '备注', width: 36 },
        { key: 'createdAt', header: '创建时间', width: 22 },
      ],
      rows: orders.map((item) => {
        const amount = Number(item.amount);
        const cost = Number(item.costAmount);
        const received = Number(item.receivedAmount);
        const profit = amount - cost;
        return {
          orderNo: item.orderNo, name: item.name, customer: item.customer.name, owner: item.owner.name,
          amount, costAmount: cost, grossProfit: Math.round(profit * 100) / 100,
          grossMargin: amount > 0 ? `${((profit / amount) * 100).toFixed(2)}%` : '--',
          receivedAmount: received, receivable: Math.round((amount - received) * 100) / 100,
          status: ORDER_STATUS_LABELS[item.status], signDate: item.signDate,
          expectedDate: item.expectedDate, productSummary: item.productSummary, remark: item.remark, createdAt: item.createdAt,
        };
      }),
      dateColumns: ['signDate', 'expectedDate'], dateTimeColumns: ['createdAt'],
      amountColumns: ['amount', 'costAmount', 'grossProfit', 'receivedAmount', 'receivable'],
    });
  });

  app.get('/api/orders', async (request) => {
    const actor = requireUser(request);
    const { page, pageSize, ...filter } = parseInput(orderListQuerySchema, request.query);
    const where = orderWhere(actor, filter);
    const [total, orders] = await prisma.$transaction([
      prisma.salesOrder.count({ where }),
      prisma.salesOrder.findMany({ where, include, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: orders.map(toOrderDTO), total, page, pageSize };
  });

  app.post('/api/orders', async (request, reply) => {
    const actor = requireUser(request);
    const input = parseInput(orderInputSchema, request.body);
    const ownerId = scopedOwnerId(actor, input.ownerId ?? undefined);
    await validateOwner(ownerId);
    await validateCustomerAccess(input.customerId, actor);
    const duplicate = await prisma.salesOrder.findUnique({ where: { orderNo: input.orderNo }, select: { id: true } });
    if (duplicate) throw conflict('订单编号已存在', 'DUPLICATE_ORDER_NO');
    const order = await prisma.salesOrder.create({ data: writeData(input, ownerId), include });
    reply.code(201);
    return toOrderDTO(order);
  });

  app.get('/api/orders/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const order = await prisma.salesOrder.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) }, include: detailInclude,
    });
    if (!order) throw notFound('订单不存在');
    return { ...toOrderDTO(order), receipts: order.receipts.map(toReceiptDTO) };
  });

  app.patch('/api/orders/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const input = parseInput(updateSchema, request.body);
    const existing = await prisma.salesOrder.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) },
    });
    if (!existing) throw notFound('订单不存在');
    const ownerId = actor.role === 'ADMIN' ? input.ownerId ?? existing.ownerId : existing.ownerId;
    const merged = parseInput(orderInputSchema, {
      orderNo: existing.orderNo, customerId: existing.customerId,
      name: existing.name, amount: Number(existing.amount), status: existing.status,
      signDate: day(existing.signDate), expectedDate: day(existing.expectedDate),
      productSummary: existing.productSummary, remark: existing.remark,
      ...input, ownerId,
    });
    await validateOwner(ownerId);
    if (merged.customerId !== existing.customerId) await validateCustomerAccess(merged.customerId, actor);
    if (merged.orderNo !== existing.orderNo) {
      const duplicate = await prisma.salesOrder.findUnique({ where: { orderNo: merged.orderNo }, select: { id: true } });
      if (duplicate) throw conflict('订单编号已存在', 'DUPLICATE_ORDER_NO');
    }
    const order = await prisma.salesOrder.update({ where: { id }, data: writeData(merged, ownerId), include });
    return toOrderDTO(order);
  });

  app.delete('/api/orders/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const order = await prisma.salesOrder.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) }, select: { id: true },
    });
    if (!order) throw notFound('订单不存在');
    await prisma.salesOrder.update({ where: { id }, data: { deletedAt: new Date() } });
    return { success: true };
  });
}
