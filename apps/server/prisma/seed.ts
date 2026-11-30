import { ensureInitialAdmin, seedDemoData } from '../src/bootstrap.js';
import { prisma } from '../src/lib/prisma.js';

try {
  await ensureInitialAdmin();
  await seedDemoData(true);
  console.log('初始化管理员与演示数据处理完成');
} finally {
  await prisma.$disconnect();
}
