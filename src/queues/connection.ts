import { env } from '../config/env.ts';
import { logger } from '../lib/logger.ts';

// BullMQ بيفتح اتصالاته الخاصة بـ Redis (واحد للـ Queue، وأكتر من واحد للـ Worker)
// لهيك منعطيه الإعدادات بس، مش الاتصال المشترك تبع الـ cache
// maxRetriesPerRequest: null إجباري للـ workers: هنن بيستنوا jobs جديدة بأوامر "blocking"
export const queueConnection = {
  url: env.redisUrl,
  maxRetriesPerRequest: null,
};

// أسماء الـ queues بمكان واحد (≈ 'emails' بـ ->onQueue('emails'))
export const QUEUES = {
  mail: 'mail',
  reminders: 'reminders',
  maintenance: 'maintenance',
} as const;

// BullMQ بيطلق حدث 'error' بكل محاولة اتصال فاشلة. بدون listener، Node بيطبع stack trace كامل كل مرة
// منطبع سطر واحد بس لحد ما يرجع الاتصال
export function logConnectionErrors(queue: {
  name: string;
  on(event: 'error', listener: (error: Error) => void): unknown;
}) {
  let lastMessage = '';
  queue.on('error', (error) => {
    if (error.message !== lastMessage) logger.warn({ queue: queue.name }, error.message);
    lastMessage = error.message;
  });
}
