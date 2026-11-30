import { CUSTOMER_LEVELS, CUSTOMER_SOURCES, VISIT_METHODS } from '@chengxing/contracts';
import type { User } from '@prisma/client';
import { config } from './config.js';
import { shanghaiDateParts } from './lib/dates.js';
import { hashPassword } from './lib/password.js';
import { prisma } from './lib/prisma.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function ensureInitialAdmin(): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { username: config.adminUsername } });
  if (existing) {
    if (existing.role !== 'ADMIN') await prisma.user.update({ where: { id: existing.id }, data: { role: 'ADMIN' } });
    return;
  }
  await prisma.user.create({
    data: {
      username: config.adminUsername,
      passwordHash: await hashPassword(config.adminPassword),
      name: '系统管理员',
      role: 'ADMIN',
      status: 'ACTIVE',
    },
  });
}

function monthDate(offset: number, sequence: number, now: Date): Date {
  if (offset === 0) return now;
  const { year, month } = shanghaiDateParts(now);
  return new Date(Date.UTC(year, month - 1 - offset, 2 + sequence % 24, 1 + sequence % 8));
}

function asDateOnly(value: Date): Date {
  const { year, month, day } = shanghaiDateParts(value);
  return new Date(Date.UTC(year, month - 1, day));
}

const demoCustomers = [
  ['甘肃云澜数字科技有限公司', '软件和信息技术服务', '兰州'],
  ['兰州星桥智慧政务有限公司', '电子政务', '兰州'],
  ['天水禾木信息科技有限公司', '企业数字化', '天水'],
  ['酒泉朔风能源科技有限公司', '新能源', '酒泉'],
  ['张掖丹霞农业发展有限公司', '现代农业', '张掖'],
  ['武威丝路云仓物流有限公司', '仓储物流', '武威'],
  ['金昌砾石智能制造有限公司', '智能制造', '金昌'],
  ['白银远帆新材料有限公司', '新材料', '白银'],
  ['定西青禾医药科技有限公司', '医药科技', '定西'],
  ['陇南松涛供应链有限公司', '供应链服务', '陇南'],
  ['平凉崆峒云教育有限公司', '教育信息化', '平凉'],
  ['庆阳北塬数据服务有限公司', '数据服务', '庆阳'],
  ['临夏河州文旅科技有限公司', '智慧文旅', '临夏'],
  ['甘南羚城生态科技有限公司', '生态环保', '甘南'],
  ['敦煌月泉数字文创有限公司', '数字文创', '敦煌'],
  ['嘉峪关钢城工业互联有限公司', '工业互联网', '嘉峪关'],
  ['兰州新区泊舟园区服务有限公司', '园区服务', '兰州新区'],
  ['甘肃麦积云山建设有限公司', '工程建设', '天水'],
  ['甘肃黄河涟漪检测有限公司', '检验检测', '兰州'],
  ['甘肃祁连雪松生物科技有限公司', '生物科技', '张掖'],
] as const;

const projectNames = [
  '电子招投标交易平台建设项目', '采购协同管理系统升级项目', '供应商全生命周期管理平台',
  '招投标文件智能编制项目', '采购订单协同与对账项目', '供应商准入及绩效评估项目',
  '电子保函与投标管理服务', '采购数据分析驾驶舱项目', '供应商门户与消息协同项目',
  '电子招投标安全运维服务',
] as const;

export async function seedDemoData(force = false): Promise<void> {
  if (!force && !config.seedDemoData) return;
  const [customerCount, orderCount, visitCount] = await Promise.all([
    prisma.customer.count(), prisma.salesOrder.count(), prisma.visit.count(),
  ]);
  if (customerCount + orderCount + visitCount > 0) return;

  const sales: User[] = [];
  for (let index = 0; index < 3; index += 1) {
    const username = `sales0${index + 1}`;
    const existing = await prisma.user.findUnique({ where: { username } });
    const user = existing ?? await prisma.user.create({
      data: {
        username,
        passwordHash: await hashPassword('Sales@2026'),
        name: ['张晓雯', '李致远', '王欣怡'][index]!,
        role: 'SALES',
        status: 'ACTIVE',
      },
    });
    sales.push(user);
  }

  const now = new Date();
  await prisma.customer.createMany({
    data: demoCustomers.map(([name, industry, region], index) => {
      const createdAt = monthDate(index % 6, index, now);
      return {
        code: `DEMO-C-${String(index + 1).padStart(3, '0')}`,
        name, industry, region,
        source: CUSTOMER_SOURCES[index % CUSTOMER_SOURCES.length]!,
        level: CUSTOMER_LEVELS[index % CUSTOMER_LEVELS.length]!,
        contactName: ['陈静', '赵明', '刘洋', '周宁', '孙悦'][index % 5]!,
        phone: `139${String(10000000 + index * 13731).padStart(8, '0')}`,
        address: `${region}市数字经济示范园区${index + 1}号（虚构地址）`,
        ownerId: sales[index % 3]!.id,
        nextFollowUp: index % 2 === 0 ? asDateOnly(new Date(now.getTime() + (index + 2) * DAY_MS)) : null,
        remark: '演示数据：客户、联系人及业务项目均为明确虚构内容。',
        createdAt,
        updatedAt: createdAt,
      };
    }),
  });

  const customers = await prisma.customer.findMany({ where: { code: { startsWith: 'DEMO-C-' } }, orderBy: { code: 'asc' } });
  await prisma.salesOrder.createMany({
    data: Array.from({ length: 30 }, (_, index) => {
      const customer = customers[index % customers.length]!;
      const createdAt = monthDate(index % 6, index + 3, now);
      const status = (['SIGNED', 'COMPLETED', 'PENDING', 'CANCELLED'] as const)[index % 4]!;
      const signed = status === 'SIGNED' || status === 'COMPLETED';
      return {
        orderNo: `DEMO-O-${String(index + 1).padStart(3, '0')}`,
        customerId: customer.id,
        ownerId: sales[(index + 1) % 3]!.id,
        name: `${customer.name.slice(0, 8)}${projectNames[index % projectNames.length]}`,
        amount: (38_000 + (index % 10) * 27_600 + Math.floor(index / 10) * 88_000).toFixed(2),
        status,
        signDate: signed ? asDateOnly(createdAt) : null,
        expectedDate: status === 'CANCELLED' ? null : asDateOnly(new Date(createdAt.getTime() + 45 * DAY_MS)),
        productSummary: ['电子招投标平台软件及实施', '采购协同SaaS服务与接口集成', '供应商管理模块与运营服务'][index % 3]!,
        remark: '虚构演示订单，仅用于功能展示。',
        createdAt,
        updatedAt: createdAt,
      };
    }),
  });

  await prisma.visit.createMany({
    data: Array.from({ length: 40 }, (_, index) => {
      const customer = customers[(index * 3) % customers.length]!;
      const visitAt = monthDate(index % 6, index + 7, now);
      return {
        customerId: customer.id,
        ownerId: sales[index % 3]!.id,
        visitAt,
        method: VISIT_METHODS[index % VISIT_METHODS.length]!,
        contactName: customer.contactName,
        content: [
          '沟通电子招投标流程现状，确认在线开标与评标协同需求。',
          '演示采购协同方案，梳理采购申请、订单及对账环节。',
          '交流供应商准入、分级和绩效考核功能，收集业务反馈。',
          '核对项目接口范围与实施计划，讨论数据迁移安排。',
        ][index % 4]!,
        result: index % 3 === 0 ? '客户认可方案方向，待内部评审后确认预算。' : '已完成需求记录，双方明确后续对接事项。',
        nextPlan: index % 2 === 0 ? '提交定制化方案及报价，安排下一轮产品演示。' : '持续跟进采购计划，补充招投标协同案例资料。',
        nextVisitAt: index % 2 === 0 ? new Date(now.getTime() + (index % 15 + 2) * DAY_MS) : null,
        createdAt: visitAt,
        updatedAt: visitAt,
      };
    }),
  });
}
