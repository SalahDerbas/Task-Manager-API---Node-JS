import { Redis } from 'ioredis';
import { env } from '../config/env.ts';
import { logger } from './logger.ts';

// اتصال Redis واحد مشترك للـ cache (متل prisma.ts: singleton عن طريق الـ module cache)
// الـ queues (BullMQ) بتفتح اتصالاتها لحالها، فهاد للـ cache والـ health check بس
export const redis = new Redis(env.redisUrl, {
  // الـ cache لازم يفشل بسرعة إذا Redis واقف، مشان نرجع للـ DB بدل ما الـ request يعلق
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  // ioredis بيعيد الاتصال لحاله: كل محاولة بتستنى أكتر، لحد ثانيتين
  retryStrategy: (times) => Math.min(times * 200, 2000),
});

// بدون هالـ listener، أي خطأ اتصال بيطبع stack trace كبير بكل محاولة
let warned = false;
redis.on('error', (error) => {
  if (!warned) logger.warn(`Redis unavailable (${error.message}). Cache is disabled until it is back.`);
  warned = true;
});
redis.on('ready', () => {
  if (warned) logger.info('Redis connection restored.');
  warned = false;
});
