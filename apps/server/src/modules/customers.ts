import type { FastifyInstance } from 'fastify';
import { customerInputSchema } from '@chengxing/contracts';
import type { Prisma } from '@prisma/client';
import { conflict, notFound, parseInput } from '../lib/errors.js';
import { sendExcel } from '../lib/excel.js';
import { customerWhere } from '../lib/filters.js';
import { dateOnlyStart } from '../lib/dates.js';
import { requireUser } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { toCustomerDTO, toOrderDTO, toVisitDTO } from '../lib/serialize.js';
import { scopedOwnerId, validateOwner } from '../lib/scope.js';
import { customerFilterSchema, customerListQuerySchema, idParamSchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

const ownerInclude = { owner: true } as const;
const orderInclude = {
  owner: true,
  customer: { select: { id: true, code: true, name: true } },
} as const;

function customerData(input: Prisma.CustomerCreateInput | Record<string, unknown>) {
  const data = { ...input } as Record<string, unknown>;
  if ('nextFollowUp' in data) data.nextFollowUp = data.nextFollowUp ? dateOnlyStart(String(data.nextFollowUp)) : null;
  return data as Prisma.CustomerUncheckedCreateInput;
}

export async function customerRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);

  app.get('/api/customers/export', async (request, reply) => {
    const actor = requireUser(request);
    const filter = parseInput(customerFilterSchema, request.query);
    const customers = await prisma.customer.findMany({
      where: customerWhere(actor, filter), include: ownerInclude, orderBy: { createdAt: 'desc' }, take: 10_000,
    });
    return sendExcel(reply, {
      sheetName: '客户列表', filename: '客户列表.xlsx', fallbackFilename: 'customers.xlsx',
      columns: [
        { key: 'code', header: '客户编号', width: 18 }, { key: 'name', header: '客户名称', width: 32 },
        { key: 'level', header: '客户等级', width: 12 }, { key: 'industry', header: '所属行业', width: 20 },
        { key: 'region', header: '所在地区', width: 18 }, { key: 'source', header: '客户来源', width: 18 },
        { key: 'contactName', header: '联系人', width: 16 }, { key: 'phone', header: '联系电话', width: 20 },
        { key: 'address', header: '地址', width: 36 }, { key: 'owner', header: '负责人', width: 16 },
        { key: 'nextFollowUp', header: '下次跟进日期', width: 18 }, { key: 'remark', header: '备注', width: 36 },
        { key: 'createdAt', header: '创建时间', width: 22 },
      ],
      rows: customers.map((item) => ({
        code: item.code, name: item.name, level: item.level, industry: item.industry, region: item.region,
        source: item.source, contactName: item.contactName, phone: item.phone, address: item.address,
        owner: item.owner.name, nextFollowUp: item.nextFollowUp, remark: item.remark, createdAt: item.createdAt,
      })),
      dateColumns: ['nextFollowUp'], dateTimeColumns: ['createdAt'],
    });
  });

  app.get('/api/customers', async (request) => {
    const actor = requireUser(request);
    const { page, pageSize, ...filter } = parseInput(customerListQuerySchema, request.query);
    const where = customerWhere(actor, filter);
    const relationScope = { deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) };
    const include = {
      ...ownerInclude,
      _count: { select: { orders: { where: relationScope }, visits: { where: relationScope } } },
    } as const;
    const [total, customers] = await prisma.$transaction([
      prisma.customer.count({ where }),
      prisma.customer.findMany({ where, include, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: customers.map(toCustomerDTO), total, page, pageSize };
  });

  app.post('/api/customers', async (request, reply) => {
    const actor = requireUser(request);
    const input = parseInput(customerInputSchema, request.body);
    const ownerId = scopedOwnerId(actor, input.ownerId ?? undefined);
    await validateOwner(ownerId);
    const duplicate = await prisma.customer.findUnique({ where: { code: input.code }, select: { id: true } });
    if (duplicate) throw conflict('客户编号已存在', 'DUPLICATE_CUSTOMER_CODE');
    const data = customerData({ ...input, ownerId });
    const customer = await prisma.customer.create({ data, include: ownerInclude });
    reply.code(201);
    return toCustomerDTO(customer);
  });

  app.get('/api/customers/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const relationScope = { deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) };
    const customer = await prisma.customer.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) },
      include: {
        ...ownerInclude,
        _count: { select: { orders: { where: relationScope }, visits: { where: relationScope } } },
        orders: { where: relationScope, include: orderInclude, orderBy: { createdAt: 'desc' } },
        visits: { where: relationScope, include: orderInclude, orderBy: { visitAt: 'desc' } },
      },
    });
    if (!customer) throw notFound('客户不存在');
    return { ...toCustomerDTO(customer), orders: customer.orders.map(toOrderDTO), visits: customer.visits.map(toVisitDTO) };
  });

  app.patch('/api/customers/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const input = parseInput(customerInputSchema.partial(), request.body);
    const existing = await prisma.customer.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) },
    });
    if (!existing) throw notFound('客户不存在');
    if (input.code && input.code !== existing.code) {
      const duplicate = await prisma.customer.findUnique({ where: { code: input.code }, select: { id: true } });
      if (duplicate) throw conflict('客户编号已存在', 'DUPLICATE_CUSTOMER_CODE');
    }
    let ownerId = existing.ownerId;
    if (actor.role === 'ADMIN' && input.ownerId) {
      await validateOwner(input.ownerId);
      ownerId = input.ownerId;
    }
    const fields = { ...input };
    delete fields.ownerId;
    const customer = await prisma.customer.update({ where: { id }, data: customerData({ ...fields, ownerId }), include: ownerInclude });
    return toCustomerDTO(customer);
  });

  app.delete('/api/customers/:id', async (request) => {
    const actor = requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const customer = await prisma.customer.findFirst({
      where: { id, deletedAt: null, ...(actor.role === 'SALES' ? { ownerId: actor.id } : {}) }, select: { id: true },
    });
    if (!customer) throw notFound('客户不存在');
    const orderCount = await prisma.salesOrder.count({ where: { customerId: id, deletedAt: null } });
    if (orderCount > 0) throw conflict('客户存在关联有效订单，不能删除', 'CUSTOMER_HAS_ORDERS');
    await prisma.customer.update({ where: { id }, data: { deletedAt: new Date() } });
    return { success: true };
  });
}
