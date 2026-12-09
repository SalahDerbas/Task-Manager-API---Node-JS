import { Worker } from 'bullmq';
import { processMailJob } from './jobs/mail.processor.ts';
import { processReminderScan } from './jobs/reminder-scan.processor.ts';
import { mailer } from './lib/mailer.ts';
import { prisma } from './lib/prisma.ts';
import { redis } from './lib/redis.ts';
import { QUEUES, queueConnection } from './queues/connection.ts';
import { mailQueue } from './queues/mail.queue.ts';
import { remindersQueue, scheduleReminderScan } from './queues/reminders.queue.ts';

// ≈ php artisan queue:work + php artisan schedule:work
// process منفصل عن الـ API: إذا الإيميلات بطيئة أو علقت، الـ API ما بيتأثر
// تشغيل: npm run worker (بـ terminal تاني جنب npm run dev)

const mailWorker = new Worker(QUEUES.mail, processMailJob, {
  connection: queueConnection,
  concurrency: 5, // 5 إيميلات بنفس الوقت
});

const remindersWorker = new Worker(QUEUES.reminders, processReminderScan, {
  connection: queueConnection,
  concurrency: 1, // فحص واحد بالمرة
});

for (const worker of [mailWorker, remindersWorker]) {
  worker.on('completed', (job, result) => console.log(`[${worker.name}] ✓ ${job.name} #${job.id}: ${result}`));
  // attemptsMade بيوضح إذا BullMQ رح يعيد المحاولة أو خلص
  worker.on('failed', (job, error) =>
    console.error(`[${worker.name}] ✗ ${job?.name} #${job?.id} (attempt ${job?.attemptsMade}): ${error.message}`),
  );
  worker.on('error', (error) => console.error(`[${worker.name}] worker error: ${error.message}`));
}

await scheduleReminderScan();
console.log(`Worker started pid=${process.pid}. Queues: ${QUEUES.mail}, ${QUEUES.reminders}`);

// Graceful shutdown: منخلّي الـ jobs اللي عم تشتغل تخلص، بعدين منسكّر كل الاتصالات
// ≈ queue:work بيستنى الـ job الحالي يخلص لما يوصله SIGTERM
async function shutdown(signal: string): Promise<void> {
  console.log(`\n${signal} received, finishing running jobs...`);
  setTimeout(() => process.exit(1), 30_000).unref();
  await Promise.all([mailWorker.close(), remindersWorker.close()]);
  await Promise.all([mailQueue.close(), remindersQueue.close()]);
  mailer.close();
  redis.disconnect();
  await prisma.$disconnect();
  console.log('Worker stopped cleanly.');
  process.exit(0);
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
