import { mailQueue } from '../../queues/mail.queue.ts';
import { maintenanceQueue } from '../../queues/maintenance.queue.ts';
import { remindersQueue, runReminderScanNow } from '../../queues/reminders.queue.ts';
import { AppError } from '../../shared/errors/app-error.ts';
import { withTimeout } from '../../shared/utils/with-timeout.ts';

// إذا Redis واقف منرجّع 503 بدل ما الـ request يعلق
function queuesUnavailable(): never {
  throw new AppError(503, 'Queue service is unavailable, please try again later');
}

// ≈ لوحة Laravel Horizon بس بشكل JSON بسيط
export const adminService = {
  async queueStats() {
    const states = ['waiting', 'active', 'delayed', 'completed', 'failed'] as const;
    const [mail, reminders, maintenance, reminderSchedules, maintenanceSchedules] = await withTimeout(
      Promise.all([
        mailQueue.getJobCounts(...states),
        remindersQueue.getJobCounts(...states),
        maintenanceQueue.getJobCounts(...states),
        remindersQueue.getJobSchedulers(),
        maintenanceQueue.getJobSchedulers(),
      ]),
      2_000,
    ).catch(queuesUnavailable);
    return {
      queues: { mail, reminders, maintenance },
      schedules: [...reminderSchedules, ...maintenanceSchedules].map((s) => ({
        id: s.key,
        pattern: s.pattern,
        nextRunAt: s.next ? new Date(s.next) : null,
      })),
    };
  },

  async runReminders() {
    const job = await withTimeout(runReminderScanNow(), 2_000).catch(queuesUnavailable);
    return { jobId: job.id, queue: remindersQueue.name };
  },
};
