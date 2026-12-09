import { prisma } from '../lib/prisma.ts';
import { queueTaskReminder } from '../queues/mail.queue.ts';

const WINDOW_HOURS = 24;

// كل ساعة: منلاقي المهام اللي موعدها خلال 24 ساعة، ولسا ما انبعتلها تذكير، ومنحط إيميل لكل وحدة بالـ queue
// ≈ Task::where('due_date', '<=', now()->addDay())->whereNull('reminder_sent_at')->each(...)
export async function processReminderScan(): Promise<string> {
  const now = new Date();
  const until = new Date(now.getTime() + WINDOW_HOURS * 60 * 60 * 1000);

  const tasks = await prisma.task.findMany({
    where: {
      status: { not: 'done' },
      reminderSentAt: null,
      dueDate: { gte: now, lte: until },
    },
    select: { id: true, dueDate: true },
    take: 500, // حد أعلى لكل دورة. اللي بيضل بينلقط بالدورة الجاية
  });

  let queued = 0;
  for (const task of tasks) {
    // منعلّم المهمة "انبعتلها تذكير" بشرط إنها لسا null
    // إذا شغّلنا أكتر من worker بنفس الوقت، واحد بس بينجح (count = 1)، فما بينبعت الإيميل مرتين
    const { count } = await prisma.task.updateMany({
      where: { id: task.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    if (count === 1 && task.dueDate) {
      await queueTaskReminder(task.id, task.dueDate);
      queued += 1;
    }
  }
  return `found ${tasks.length} task(s) due within ${WINDOW_HOURS}h, queued ${queued} reminder(s)`;
}
