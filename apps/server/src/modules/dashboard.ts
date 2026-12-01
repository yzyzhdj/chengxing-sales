import type { FastifyInstance } from 'fastify';
import type { Prisma } from '@prisma/client';
import { ORDER_STATUSES, type DashboardDTO } from '@chengxing/contracts';
import { currentShanghaiMonthStart, nextShanghaiMonthStart, recentShanghaiMonths } from '../lib/dates.js';
import { parseInput } from '../lib/errors.js';
import { purchaseOrderAccessWhere } from '../lib/filters.js';
import { requireUser } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { round2, toCustomerDTO, toVisitDTO } from '../lib/serialize.js';
import { dashboardQuerySchema } from '../lib/validation.js';
import { authenticate } from './auth.js';

const visitInclude = { owner: true, customer: { select: { id: true, code: true, name: true } } } as const;

export async function dashboardRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/dashboard/summary', { preHandler: authenticate }, async (request) => {
    const actor = requireUser(request);
    const query = parseInput(dashboardQuerySchema, request.query);
    const ownerId = actor.role === 'SALES' ? actor.id : query.ownerId;
    const scope = { deletedAt: null, ...(ownerId ? { ownerId } : {}) };
    const now = new Date();
    const monthStart = currentShanghaiMonthStart(now);
    const monthEnd = nextShanghaiMonthStart(monthStart);
    const periodMonth = query.period === 'month';
    const financeOrderScope: Prisma.SalesOrderWhereInput = { deletedAt: null, ...(ownerId ? { ownerId } : {}), status: { in: ['SIGNED', 'COMPLETED'] } };
    // SALES 应付含本人负责或本人订单关联的采购单（FR-2/AC-7）；ADMIN 可按负责人筛选。
    const financePOScope: Prisma.PurchaseOrderWhereInput = { deletedAt: null, ...purchaseOrderAccessWhere(actor, ownerId) };
    const months = recentShanghaiMonths(now, 6);
    const first = months[0]!;
    const last = months[months.length - 1]!;

    const [customerTotal, monthNewCustomers, monthVisitCount, statusGroups, recentVisits, followUps, trendOrders, financeOrders, financePOs] = await Promise.all([
      prisma.customer.count({ where: scope }),
      prisma.customer.count({ where: { ...scope, createdAt: { gte: monthStart, lt: monthEnd } } }),
      prisma.visit.count({ where: { ...scope, visitAt: { gte: monthStart, lt: monthEnd } } }),
      prisma.salesOrder.groupBy({ by: ['status'], where: scope, _count: { _all: true } }),
      prisma.visit.findMany({ where: scope, include: visitInclude, orderBy: { visitAt: 'desc' }, take: 5 }),
      prisma.customer.findMany({
        where: { ...scope, nextFollowUp: { not: null } }, include: { owner: true },
        orderBy: [{ nextFollowUp: 'asc' }, { createdAt: 'desc' }], take: 5,
      }),
      prisma.salesOrder.findMany({
        where: {
          ...scope,
          OR: [
            { status: { in: ['SIGNED', 'COMPLETED'] }, signDate: { gte: first.dateStart, lt: last.dateEnd } },
            { createdAt: { gte: first.start, lt: last.end } },
          ],
        },
        select: { status: true, amount: true, signDate: true, createdAt: true },
      }),
      prisma.salesOrder.findMany({
        where: { ...financeOrderScope, ...(periodMonth ? { signDate: { gte: monthStart, lt: monthEnd } } : {}) },
        select: { id: true, amount: true, receivedAmount: true, costAmount: true },
      }),
      prisma.purchaseOrder.findMany({
        where: financePOScope,
        select: { id: true, amount: true, paidAmount: true, orderId: true, createdAt: true, order: { select: { signDate: true } } },
      }),
    ]);

    const trend = months.map((month) => {
      let signedAmount = 0;
      let orderCount = 0;
      for (const order of trendOrders) {
        if (['SIGNED', 'COMPLETED'].includes(order.status) && order.signDate && order.signDate >= month.dateStart && order.signDate < month.dateEnd) {
          signedAmount += Number(order.amount);
        }
        if (order.createdAt >= month.start && order.createdAt < month.end) orderCount += 1;
      }
      return { month: month.month, signedAmount, orderCount };
    });

    let receivableTotal = 0;
    let grossProfitTotal = 0;
    let orderAmountTotal = 0;
    for (const order of financeOrders) {
      const amount = Number(order.amount);
      receivableTotal += amount - Number(order.receivedAmount);
      grossProfitTotal += amount - Number(order.costAmount);
      orderAmountTotal += amount;
    }
    let payableTotal = 0;
    for (const po of financePOs) {
      if (periodMonth) {
        if (po.orderId) {
          const signDate = po.order?.signDate;
          if (!signDate || signDate < monthStart || signDate >= monthEnd) continue;
        } else if (po.createdAt < monthStart || po.createdAt >= monthEnd) {
          continue;
        }
      }
      payableTotal += Number(po.amount) - Number(po.paidAmount);
    }
    const grossMargin = orderAmountTotal > 0 ? round2(grossProfitTotal / orderAmountTotal) : null;

    const statusCounts = new Map(statusGroups.map((group) => [group.status, group._count._all]));
    const result: DashboardDTO = {
      metrics: {
        customerTotal,
        monthNewCustomers,
        monthOrderCount: trend[trend.length - 1]!.orderCount,
        monthSignedAmount: trend[trend.length - 1]!.signedAmount,
        monthVisitCount,
      },
      trend,
      statusDistribution: ORDER_STATUSES.map((status) => ({ status, count: statusCounts.get(status) ?? 0 })),
      recentVisits: recentVisits.map(toVisitDTO),
      followUps: followUps.map(toCustomerDTO),
      finance: {
        receivableTotal: round2(receivableTotal),
        payableTotal: round2(payableTotal),
        grossProfitTotal: round2(grossProfitTotal),
        grossMargin,
      },
    };
    return result;
  });
}
