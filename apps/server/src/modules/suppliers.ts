import type { FastifyInstance } from 'fastify';
import { supplierInputSchema } from '@chengxing/contracts';
import { notFound, parseInput } from '../lib/errors.js';
import { supplierWhere } from '../lib/filters.js';
import { requireAdmin, requireUser } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { toSupplierDTO } from '../lib/serialize.js';
import { idParamSchema, supplierListQuerySchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

export async function supplierRoutes(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', authenticate);

  app.get('/api/suppliers', async (request) => {
    const actor = requireUser(request);
    void actor;
    const { page, pageSize, ...filter } = parseInput(supplierListQuerySchema, request.query);
    const where = supplierWhere(filter);
    const [total, suppliers] = await prisma.$transaction([
      prisma.supplier.count({ where }),
      prisma.supplier.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize }),
    ]);
    return { items: suppliers.map(toSupplierDTO), total, page, pageSize };
  });

  app.get('/api/suppliers/:id', async (request) => {
    requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const supplier = await prisma.supplier.findFirst({ where: { id, deletedAt: null } });
    if (!supplier) throw notFound('供应商不存在');
    return toSupplierDTO(supplier);
  });

  app.post('/api/suppliers', async (request, reply) => {
    requireUser(request);
    const input = parseInput(supplierInputSchema, request.body);
    const supplier = await prisma.supplier.create({ data: { ...input } });
    reply.code(201);
    return toSupplierDTO(supplier);
  });

  app.patch('/api/suppliers/:id', async (request) => {
    requireUser(request);
    const { id } = parseInput(idParamSchema, request.params);
    const input = parseInput(supplierInputSchema.partial(), request.body);
    const existing = await prisma.supplier.findFirst({ where: { id, deletedAt: null } });
    if (!existing) throw notFound('供应商不存在');
    const supplier = await prisma.supplier.update({ where: { id }, data: { ...input } });
    return toSupplierDTO(supplier);
  });

  app.delete('/api/suppliers/:id', async (request) => {
    requireAdmin(request);
    const { id } = parseInput(idParamSchema, request.params);
    const supplier = await prisma.supplier.findFirst({ where: { id, deletedAt: null }, select: { id: true } });
    if (!supplier) throw notFound('供应商不存在');
    await prisma.supplier.update({ where: { id }, data: { deletedAt: new Date() } });
    return { success: true };
  });
}
