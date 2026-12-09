import { createApp } from './app.ts';
import { env } from './config/env.ts';
import { prisma } from './lib/prisma.ts';
import { redis } from './lib/redis.ts';
import { mailQueue } from './queues/mail.queue.ts';
import { remindersQueue } from './queues/reminders.queue.ts';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port} [${env.nodeEnv}] pid=${process.pid}`);
});

// Graceful shutdown: نوقف استقبال requests جديدة، نخلّص الحالية، ونسكّر اتصالات الـ DB و Redis
function shutdown(signal: string): void {
  console.log(`\n${signal} received, closing server...`);

  server.close(async (err) => {
    await Promise.all([mailQueue.close(), remindersQueue.close()]);
    redis.disconnect();
    await prisma.$disconnect();
    if (err) {
      console.error('Error while closing server:', err);
      process.exit(1);
    }
    console.log('Server and database connections closed cleanly.');
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
  process.exit(1);
});
