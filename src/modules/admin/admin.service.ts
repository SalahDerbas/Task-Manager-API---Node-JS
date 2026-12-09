import { mailQueue } from '../../queues/mail.queue.ts';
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
    const [mail, reminders, schedulers] = await withTimeout(
      Promise.all([
        mailQueue.getJobCounts(...states),
        remindersQueue.getJobCounts(...states),
        remindersQueue.getJobSchedulers(),
      ]),
      2_000,
    ).catch(queuesUnavailable);
    return {
      queues: { mail, reminders },
      schedules: schedulers.map((s) => ({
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
