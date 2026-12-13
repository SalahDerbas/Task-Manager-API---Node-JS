import { createApp } from './app.ts';
import { env } from './config/env.ts';
import { logger } from './lib/logger.ts';
import { prisma } from './lib/prisma.ts';
import { redis } from './lib/redis.ts';
import { mailQueue } from './queues/mail.queue.ts';
import { maintenanceQueue } from './queues/maintenance.queue.ts';
import { remindersQueue } from './queues/reminders.queue.ts';

const app = createApp();

const server = app.listen(env.port, () => {
  logger.info(`Server running on http://localhost:${env.port} [${env.nodeEnv}]`);
});

// Graceful shutdown: نوقف استقبال requests جديدة، نخلّص الحالية، ونسكّر اتصالات الـ DB و Redis
function shutdown(signal: string): void {
  logger.info(`${signal} received, closing server...`);

  server.close(async (err) => {
    await Promise.all([mailQueue.close(), remindersQueue.close(), maintenanceQueue.close()]);
    redis.disconnect();
    await prisma.$disconnect();
    if (err) {
      logger.error({ err }, 'Error while closing server');
      process.exit(1);
    }
    logger.info('Server and database connections closed cleanly.');
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  logger.fatal({ err: reason }, 'Unhandled promise rejection');
  process.exit(1);
});
