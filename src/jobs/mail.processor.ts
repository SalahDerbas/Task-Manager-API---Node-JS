import type { Job } from 'bullmq';
import { UnrecoverableError } from 'bullmq';
import { sendMail } from '../lib/mailer.ts';
import { prisma } from '../lib/prisma.ts';
import { taskReminderEmail, welcomeEmail } from '../modules/mail/mail.templates.ts';
import type { MailJob } from '../queues/mail.queue.ts';

// ≈ handle() بكلاس الـ Job بـ Laravel
// اللي بترجّعه الدالة بينحفظ كـ "نتيجة" الـ job، واللي بترميه (throw) بيخلي BullMQ يعيد المحاولة
export async function processMailJob(job: Job<MailJob['data'], string, MailJob['name']>): Promise<string> {
  switch (job.name) {
    case 'welcome': {
      const { userId } = job.data as { userId: number };
      const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } });
      // المستخدم انحذف: ما في فايدة نعيد المحاولة (≈ $this->fail() بدون retry)
      if (!user) throw new UnrecoverableError(`User ${userId} no longer exists`);
      const messageId = await sendMail(welcomeEmail(user));
      return `welcome sent to ${user.email} (${messageId})`;
    }

    case 'task-reminder': {
      const { taskId } = job.data as { taskId: number };
      const task = await prisma.task.findUnique({
        where: { id: taskId },
        include: { user: { select: { name: true, email: true } } },
      });
      // بين ما انحط الـ job وما اشتغل، ممكن المهمة انحذفت أو خلصت أو تغيّر موعدها
      // منفحص الحالة الحالية، مش الحالة وقت ما انحط الـ job
      if (!task) return `skipped: task ${taskId} was deleted`;
      if (task.status === 'done') return `skipped: task ${taskId} is done`;
      if (!task.dueDate) return `skipped: task ${taskId} has no due date`;
      const messageId = await sendMail(
        taskReminderEmail(task.user, { id: task.id, title: task.title, dueDate: task.dueDate }),
      );
      return `reminder for task ${taskId} sent to ${task.user.email} (${messageId})`;
    }

    default:
      throw new UnrecoverableError(`Unknown mail job: ${job.name}`);
  }
}
