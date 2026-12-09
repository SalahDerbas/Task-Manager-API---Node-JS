import { Queue } from 'bullmq';
import { env } from '../config/env.ts';
import { logConnectionErrors, QUEUES, queueConnection } from './connection.ts';

// ≈ app/Console/Kernel.php → $schedule->job(new ScanDueTasks)->hourly()
// بـ Laravel لازم cron على السيرفر يشغّل schedule:run كل دقيقة
// هون BullMQ نفسه بيحفظ الجدول بـ Redis وبيحط الـ job بالوقت الصح، فما منحتاج cron بالنظام
export const remindersQueue = new Queue(QUEUES.reminders, {
  connection: queueConnection,
  defaultJobOptions: { removeOnComplete: { count: 50 }, removeOnFail: { count: 50 } },
});
logConnectionErrors(remindersQueue);

const SCHEDULER_ID = 'scan-due-tasks';

// upsert = إذا موجود منحدّثه، وإذا لأ منعمله. فتشغيل الـ worker أكتر من مرة ما بيعمل جدول مكرر
export function scheduleReminderScan() {
  return remindersQueue.upsertJobScheduler(SCHEDULER_ID, { pattern: env.reminderCron }, { name: 'scan' });
}

// للتجربة: نشغّل الفحص هلق بدل ما نستنى الساعة الجاية (≈ php artisan schedule:test)
export function runReminderScanNow() {
  return remindersQueue.add('scan', {});
}
