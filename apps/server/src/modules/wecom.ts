import type { FastifyInstance, FastifyRequest } from 'fastify';
import { config } from '../config.js';
import { shanghaiDayEndExclusive, shanghaiDayStart, shanghaiTodayDate } from '../lib/dates.js';
import { ApiError } from '../lib/errors.js';
import { requireAdmin } from '../lib/http.js';
import { prisma } from '../lib/prisma.js';
import { round2 } from '../lib/serialize.js';
import { isWecomConfigured, sendTextMessage } from '../lib/wecom.js';

const wecomDisabled = () => new ApiError(503, 'WECOM_DISABLED', '企业微信未配置，无法推送提醒');
const DAY_MS = 24 * 60 * 60 * 1000;

/** 允许管理员会话，或携带与 WECOM_REMINDER_TOKEN 一致的请求头（供外部定时任务调用）。 */
function authorizeReminder(request: FastifyRequest): void {
  const token = request.headers['x-reminder-token'];
  if (config.wecomReminderToken && typeof token === 'string' && token === config.wecomReminderToken) return;
  requireAdmin(request);
}

interface Reminder {
  visitCount: number;
  payableCount: number;
  payableAmount: number;
  receivableCount: number;
  receivableAmount: number;
}

function ensure(map: Map<string, Reminder>, ownerId: string): Reminder {
  let entry = map.get(ownerId);
  if (!entry) {
    entry = { visitCount: 0, payableCount: 0, payableAmount: 0, receivableCount: 0, receivableAmount: 0 };
    map.set(ownerId, entry);
  }
  return entry;
}

export async function wecomRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/wecom/status', { preHandler: async (request) => requireAdmin(request) }, async () => ({
    configured: isWecomConfigured(),
    corpId: config.wecomCorpId ? `${config.wecomCorpId.slice(0, 4)}****` : '',
    agentId: config.wecomAgentId || '',
    autoCreateUser: config.wecomAutoCreateUser,
    reminderTokenConfigured: Boolean(config.wecomReminderToken),
  }));

  // 汇总拜访/应付到期/应收逾期并推送到各负责人的企业微信
  app.post('/api/wecom/reminders/run', { preHandler: async (request) => authorizeReminder(request) }, async (request) => {
    if (!isWecomConfigured()) throw wecomDisabled();

    const now = new Date();
    const today = shanghaiTodayDate(now);
    const dayEnd = shanghaiDayEndExclusive(today);
    const overdueCutoff = new Date(shanghaiDayStart(today).getTime() - 30 * DAY_MS);

    const byOwner = new Map<string, Reminder>();

    const [visits, payableOrders, receivableOrders] = await Promise.all([
      prisma.visit.findMany({
        where: { deletedAt: null, nextVisitAt: { not: null, lt: dayEnd } },
        select: { ownerId: true },
      }),
      prisma.purchaseOrder.findMany({
        where: { deletedAt: null, status: { in: ['PENDING', 'PARTIAL'] }, expectedPayDate: { not: null, lt: dayEnd } },
        select: { ownerId: true, amount: true, paidAmount: true },
      }),
      prisma.salesOrder.findMany({
        where: { deletedAt: null, status: { in: ['SIGNED', 'COMPLETED'] }, signDate: { not: null, lt: overdueCutoff } },
        select: { ownerId: true, amount: true, receivedAmount: true },
      }),
    ]);

    for (const visit of visits) ensure(byOwner, visit.ownerId).visitCount += 1;
    for (const po of payableOrders) {
      const payable = Number(po.amount) - Number(po.paidAmount);
      if (payable <= 0) continue;
      const reminder = ensure(byOwner, po.ownerId);
      reminder.payableCount += 1;
      reminder.payableAmount += payable;
    }
    for (const order of receivableOrders) {
      const receivable = Number(order.amount) - Number(order.receivedAmount);
      if (receivable <= 0) continue;
      const reminder = ensure(byOwner, order.ownerId);
      reminder.receivableCount += 1;
      reminder.receivableAmount += receivable;
    }

    const ownerIds = [...byOwner.keys()];
    if (ownerIds.length === 0) return { sent: 0, skipped: 0, owners: [] };

    const users = await prisma.user.findMany({
      where: { id: { in: ownerIds }, status: 'ACTIVE', wecomUserId: { not: null } },
      select: { id: true, name: true, wecomUserId: true },
    });

    const results: Array<{ ownerId: string; name: string; sent: boolean; error?: string }> = [];
    let sent = 0;
    for (const user of users) {
      const reminder = byOwner.get(user.id);
      if (!reminder || !user.wecomUserId) continue;
      const lines = [`【成兴销售提醒】${today}`, `负责人：${user.name}`];
      if (reminder.visitCount > 0) lines.push(`• 待回访客户：${reminder.visitCount} 条`);
      if (reminder.payableCount > 0) lines.push(`• 应付到期：${reminder.payableCount} 单，合计 ¥${round2(reminder.payableAmount)}`);
      if (reminder.receivableCount > 0) lines.push(`• 应收逾期：${reminder.receivableCount} 单，合计 ¥${round2(reminder.receivableAmount)}`);
      try {
        await sendTextMessage(user.wecomUserId, lines.join('\n'));
        sent += 1;
        results.push({ ownerId: user.id, name: user.name, sent: true });
      } catch (error) {
        request.log.warn({ err: error, userId: user.id }, '企业微信提醒发送失败');
        results.push({ ownerId: user.id, name: user.name, sent: false, error: (error as Error).message });
      }
    }

    return { sent, skipped: ownerIds.length - sent, owners: results };
  });
}
