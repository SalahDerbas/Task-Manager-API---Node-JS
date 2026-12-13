import { Worker } from 'bullmq';
import { processMailJob } from './jobs/mail.processor.ts';
import { processReminderScan } from './jobs/reminder-scan.processor.ts';
import { processTokenCleanup } from './jobs/token-cleanup.processor.ts';
import { logger as rootLogger } from './lib/logger.ts';
import { mailer } from './lib/mailer.ts';
import { prisma } from './lib/prisma.ts';
import { redis } from './lib/redis.ts';
import { QUEUES, queueConnection } from './queues/connection.ts';
import { mailQueue } from './queues/mail.queue.ts';
import { maintenanceQueue, scheduleMaintenance } from './queues/maintenance.queue.ts';
import { remindersQueue, scheduleReminderScan } from './queues/reminders.queue.ts';

// ≈ php artisan queue:work + php artisan schedule:work
// process منفصل عن الـ API: إذا الإيميلات بطيئة أو علقت، الـ API ما بيتأثر
// تشغيل: npm run worker (بـ terminal تاني جنب npm run dev)

// child logger: كل سطر من الـ worker بيطلع معه component=worker
const logger = rootLogger.child({ component: 'worker' });

const mailWorker = new Worker(QUEUES.mail, processMailJob, {
  connection: queueConnection,
  concurrency: 5, // 5 إيميلات بنفس الوقت
});

const remindersWorker = new Worker(QUEUES.reminders, processReminderScan, {
  connection: queueConnection,
  concurrency: 1, // فحص واحد بالمرة
});

const maintenanceWorker = new Worker(QUEUES.maintenance, processTokenCleanup, {
  connection: queueConnection,
  concurrency: 1,
});

const workers = [mailWorker, remindersWorker, maintenanceWorker];

for (const worker of workers) {
  worker.on('completed', (job, result) =>
    logger.info({ queue: worker.name, job: job.name, jobId: job.id }, `✓ ${result}`),
  );
  // attemptsMade بيوضح إذا BullMQ رح يعيد المحاولة أو خلص
  worker.on('failed', (job, error) =>
    logger.error(
      { queue: worker.name, job: job?.name, jobId: job?.id, attempt: job?.attemptsMade, err: error },
      `✗ ${error.message}`,
    ),
  );
  worker.on('error', (error) => logger.error({ queue: worker.name, err: error }, 'Worker error'));
}

await Promise.all([scheduleReminderScan(), scheduleMaintenance()]);
logger.info(`Worker started. Queues: ${Object.values(QUEUES).join(', ')}`);

// Graceful shutdown: منخلّي الـ jobs اللي عم تشتغل تخلص، بعدين منسكّر كل الاتصالات
// ≈ queue:work بيستنى الـ job الحالي يخلص لما يوصله SIGTERM
async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received, finishing running jobs...`);
  setTimeout(() => process.exit(1), 30_000).unref();
  await Promise.all(workers.map((worker) => worker.close()));
  await Promise.all([mailQueue.close(), remindersQueue.close(), maintenanceQueue.close()]);
  mailer.close();
  redis.disconnect();
  await prisma.$disconnect();
  logger.info('Worker stopped cleanly.');
  logger.flush();
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
