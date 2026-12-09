import { Queue } from 'bullmq';
import { logConnectionErrors, QUEUES, queueConnection } from './connection.ts';

// الـ jobs اللي بتنحط بهالـ queue (≈ كلاسات الـ Mailable/Job بـ Laravel)
// بنحط بالـ job الـ id بس، مش كل البيانات: الـ worker بيجيب أحدث نسخة من الـ DB وقت التنفيذ
// (≈ SerializesModels بـ Laravel: بيخزّن الـ id وبيرجع يجيب الـ model)
export type MailJob =
  | { name: 'welcome'; data: { userId: number } }
  | { name: 'task-reminder'; data: { taskId: number } };

export const mailQueue = new Queue<MailJob['data'], string, MailJob['name']>(QUEUES.mail, {
  connection: queueConnection,
  defaultJobOptions: {
    attempts: 3, // ≈ public $tries = 3
    backoff: { type: 'exponential', delay: 5_000 }, // 5 ثواني، بعدين 10، بعدين 20 (≈ $backoff)
    removeOnComplete: { count: 100 }, // منخلي آخر 100 ناجحة بس، مشان Redis ما يمتلي
    removeOnFail: { count: 500 }, // الفاشلة منخليها أكتر مشان نفحصها (≈ failed_jobs)
  },
});
logConnectionErrors(mailQueue);

// ≈ Mail::to($user)->queue(new WelcomeMail($user))
// jobId ثابت = ما بينبعت نفس الإيميل مرتين حتى لو انطلب مرتين
export function queueWelcomeEmail(userId: number) {
  return mailQueue.add('welcome', { userId }, { jobId: `welcome-${userId}` });
}

export function queueTaskReminder(taskId: number, dueDate: Date) {
  return mailQueue.add('task-reminder', { taskId }, { jobId: `reminder-${taskId}-${dueDate.getTime()}` });
}
