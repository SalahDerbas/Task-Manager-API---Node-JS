import { afterAll } from 'vitest';
import { prisma } from '../src/lib/prisma.ts';
import { redis } from '../src/lib/redis.ts';
import { mailQueue } from '../src/queues/mail.queue.ts';
import { maintenanceQueue } from '../src/queues/maintenance.queue.ts';
import { remindersQueue } from '../src/queues/reminders.queue.ts';

// بآخر كل ملف اختبار منسكّر الاتصالات، وإلا الاختبار بيضل معلّق ومستني
afterAll(async () => {
  await Promise.all([mailQueue.close(), remindersQueue.close(), maintenanceQueue.close()]);
  redis.disconnect();
  await prisma.$disconnect();
});
