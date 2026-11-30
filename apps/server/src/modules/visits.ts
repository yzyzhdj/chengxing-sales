import type { FastifyInstance } from 'fastify';
import { visitInputSchema } from '@chengxing/contracts';
import { notFound, parseInput } from '../lib/errors.js';
import { sendExcel } from '../lib/excel.js';
import { visitWhere } from '../lib/filters.js';
import { requireUser } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { toVisitDTO } from '../lib/serialize.js';
import { scopedOwnerId, validateCustomerAccess, validateOwner } from '../lib/scope.js';
import { idParamSchema, visitFilterSchema, visitListQuerySchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

const include = { owner: true, customer: { select: { id: true, code: true, name: true } } } as const;
const updateSchema = visitInputSchema.partial();
const writeData = (input: ReturnType<typeof visitInputSchema.parse>, ownerId: string) => ({
  customerId: input.customerId,
  ownerId,
  visitAt: new Date(input.visitAt),
  method: input.method,
  contactName: input.contactName,
  content: input.content,
  result: input.result,
  nextPlan: input.nextPlan,
  nextVisitAt: input.nextVisitAt ? new Date(input.nextVisitAt) : null,
});

export async function visitRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);

  app.get('/api/visits/export', async (request, reply) => {
    const actor = requireUser(request);
    const filter = parseInput(visitFilterSchema, request.query);
    const visits = await prisma.visit.findMany({ where: visitWhere(actor, filter), include, orderBy: { visitAt: 'desc' }, take: 10_000 });
    return sendExcel(reply, {
      sheetName: '拜访记录', filename: '客户拜访记录.xlsx', fallbackFilename: 'visits.xlsx',
      columns: [
        { key: 'visitAt', header: '拜访时间', width: 22 }, { key: 'customer', header: '客户名称', width: 32 },
        { key: 'owner', header: '负责人', width: 16 }, { key: 'method', header: '拜访方式', width: 16 },
        { key: 'contactName', header: '联系人', width: 16 }, { key: 'content', header: '拜访内容', width: 52 },
        { key: 'result', header: '拜访结果', width: 42 }, { key: 'nextPlan', header: '下一步计划', width: 42 },
        { key: 'nextVisitAt', header: '下次拜访时间', width: 22 }, { key: 'createdAt', header: '创建时间', width: 22 },
      ],
      rows: visits.map((item) => ({
        visitAt: item.visitAt, customer: item.customer.name, owner: item.owner.name, method: item.method,
        contactName: item.contactName, content: item.content, result: item.result, nextPlan: item.nextPlan,
        nextVisitAt: item.nextVisitAt, createdAt: item.createdAt,
      })),
      dateTimeColumns: ['visitAt', 'nextVisitAt', 'createdAt'],
    });
  });

  app.get('/api/visits', async (request) => {
    const actor = requireUser(request);
    const { page, pageSize, ...filter } = parseInput(visitListQuerySchema, request.query);
    const where = visitWhere(actor, filter);
    const [total, visits] = await prisma.$transaction([
      prisma.visit.count({ where }),
      prisma.visit.findMany({ where, include, orderBy: { visitAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: visits.map(toVisitDTO), total, page, pageSize };
  });

  app.post('/api/visits', async (request, reply) => {
    const actor = requireUser(request);
    const input = parseInput(visitInputSchema, request.body);
    const ownerId = scopedOwnerId(actor, input.ownerId ?? undefined);
    await validateOwner(ownerId);
    await validateCustomerAccess(input.customerId, actor);
    const visit = await prisma.visit.create({ data: writeData(input, ownerId), include });
    reply.code(201);
    return toVisitDTO(visit);
  });

  app.get('/api/visits/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const visit = await prisma.visit.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) }, include,
    });
    if (!visit) throw notFound('拜访记录不存在');
    return toVisitDTO(visit);
  });

  app.patch('/api/visits/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const input = parseInput(updateSchema, request.body);
    const existing = await prisma.visit.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) },
    });
    if (!existing) throw notFound('拜访记录不存在');
    const ownerId = actor.role === 'ADMIN' ? input.ownerId ?? existing.ownerId : existing.ownerId;
    const merged = parseInput(visitInputSchema, {
      customerId: existing.customerId, visitAt: existing.visitAt.toISOString(),
      method: existing.method, contactName: existing.contactName, content: existing.content,
      result: existing.result, nextPlan: existing.nextPlan, nextVisitAt: existing.nextVisitAt?.toISOString() ?? null,
      ...input, ownerId,
    });
    await validateOwner(ownerId);
    if (merged.customerId !== existing.customerId) await validateCustomerAccess(merged.customerId, actor);
    const visit = await prisma.visit.update({ where: { id }, data: writeData(merged, ownerId), include });
    return toVisitDTO(visit);
  });

  app.delete('/api/visits/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const visit = await prisma.visit.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) }, select: { id: true },
    });
    if (!visit) throw notFound('拜访记录不存在');
    await prisma.visit.update({ where: { id }, data: { deletedAt: new Date() } });
    return { success: true };
  });
}
