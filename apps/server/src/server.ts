import { buildApp } from './app.js';
import { ensureInitialAdmin, seedDemoData } from './bootstrap.js';
import { config } from './config.js';
import { prisma } from './lib/prisma.js';

async function start() {
  await ensureInitialAdmin();
  await seedDemoData();
  const app = await buildApp();
  try {
    await app.listen({ host: config.host, port: config.port });
  } catch (error) {
    app.log.error(error);
    await app.close();
    process.exit(1);
  }
}

start().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});
