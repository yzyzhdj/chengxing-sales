import type { Prisma } from '@prisma/client';
import { dateOnlyStart, shanghaiTodayDate } from './dates.js';

/**
 * 财务汇总字段回写工具。
 * 所有方法都接受一个事务客户端（Prisma.TransactionClient 或 PrismaClient），
 * 调用方需在 prisma.$transaction 内执行，以保证「流水写入」与「汇总更新」原子一致。
 */

/** 重算销售订单的成本（= 该订单未删除采购单金额之和）。 */
export async function recomputeOrderCost(client: Prisma.TransactionClient, orderId: string): Promise<void> {
  const agg = await client.purchaseOrder.aggregate({
    where: { orderId, deletedAt: null },
    _sum: { amount: true },
  });
  await client.salesOrder.update({
    where: { id: orderId },
    data: { costAmount: agg._sum.amount ?? 0 },
  });
}

/** 重算销售订单的已收金额（= 该订单未删除收款流水之和）。 */
export async function recomputeOrderReceived(client: Prisma.TransactionClient, orderId: string): Promise<void> {
  const agg = await client.receipt.aggregate({
    where: { orderId, deletedAt: null },
    _sum: { amount: true },
  });
  await client.salesOrder.update({
    where: { id: orderId },
    data: { receivedAmount: agg._sum.amount ?? 0 },
  });
}

/** 重算采购订单的已付金额，并联动更新状态与实际付款日期。
 *  - 状态：CANCELLED 保留；否则 paid<=0 → PENDING，paid>=amount → PAID，其余 PARTIAL。
 *  - actualPayDate：转入 PAID 时记上海当日；保持 PAID 时保留原值；转出 PAID（回退）时清空；CANCELLED 保留原值。
 *  `now` 仅用于测试注入当前时间，默认取系统当前时间（内部仍按上海时区换算日期）。 */
export async function recomputePurchasePaid(
  client: Prisma.TransactionClient,
  purchaseOrderId: string,
  now: Date = new Date(),
): Promise<void> {
  const [agg, po] = await Promise.all([
    client.payment.aggregate({
      where: { purchaseOrderId, deletedAt: null },
      _sum: { amount: true },
    }),
    client.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      select: { amount: true, status: true, actualPayDate: true },
    }),
  ]);
  if (!po) return;

  const paid = Number(agg._sum.amount ?? 0);
  const amount = Number(po.amount);
  const prevStatus = po.status;
  const status = prevStatus === 'CANCELLED'
    ? 'CANCELLED'
    : paid <= 0 ? 'PENDING' : paid >= amount ? 'PAID' : 'PARTIAL';

  let actualPayDate: Date | null;
  if (status === 'PAID') {
    actualPayDate = prevStatus === 'PAID' ? po.actualPayDate : dateOnlyStart(shanghaiTodayDate(now));
  } else if (status === 'CANCELLED') {
    actualPayDate = po.actualPayDate;
  } else {
    actualPayDate = null;
  }

  await client.purchaseOrder.update({
    where: { id: purchaseOrderId },
    data: { paidAmount: paid, status, actualPayDate },
  });
}
