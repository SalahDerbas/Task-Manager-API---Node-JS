import { type IncrementResponse, rateLimit } from 'express-rate-limit';
import { type RedisReply, RedisStore } from 'rate-limit-redis';
import { env } from '../config/env.ts';
import { logger } from '../lib/logger.ts';
import { redis } from '../lib/redis.ts';
import { AppError } from '../shared/errors/app-error.ts';

// ≈ middleware('throttle:60,1') بـ Laravel، مع CACHE_STORE=redis
// العدّاد محفوظ بـ Redis: إذا شغّلت 3 نسخ من الـ API ورا load balancer، الثلاثة بيشاركوا نفس العدّاد
// (لو كان بالـ memory، كل نسخة بتعدّ لحالها، فالحد الحقيقي بيصير 3 أضعاف)

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// اتصال الـ cache عنا بيرفض الأوامر فوراً إذا Redis مش جاهز (مشان ما يعلق request)
// بس أول ما يشتغل السيرفر، الاتصال بياخد كم ميلي ثانية ليفتح، فمنستنى شوي بهالحالة بس
const STARTING = new Set(['wait', 'connecting', 'connect']);

async function sendCommand(command: string, ...args: string[]): Promise<RedisReply> {
  if (STARTING.has(redis.status)) {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        redis.off('ready', onReady);
        reject(new Error('Redis is not ready'));
      }, 2_000);
      const onReady = () => {
        clearTimeout(timer);
        resolve();
      };
      redis.once('ready', onReady);
    });
  }
  return (await redis.call(command, ...args)) as RedisReply;
}

// إذا Redis واقف، المكتبة بتطبع خطأ طويل مع كل request. منلقطه نحنا ومنطبع سطر واحد بس
// ومنعتبره "أول محاولة"، يعني الطلب بيمرق (نفس فلسفة الـ cache: Redis تحسين، مش شرط)
let storeDown = false;

class ResilientRedisStore extends RedisStore {
  override async increment(key: string): Promise<IncrementResponse> {
    try {
      const result = await super.increment(key);
      if (storeDown) logger.info('Rate limiting is back on');
      storeDown = false;
      return result;
    } catch (error) {
      if (!storeDown) logger.warn(`Rate limiting is off until Redis is back (${(error as Error).message})`);
      storeDown = true;
      return { totalHits: 1, resetTime: new Date(Date.now() + FIFTEEN_MINUTES) };
    }
  }

  override async decrement(key: string): Promise<void> {
    await super.decrement(key).catch(() => undefined);
  }
}

function createLimiter(options: { prefix: string; limit: number; skipSuccessfulRequests?: boolean; message?: string }) {
  return rateLimit({
    windowMs: FIFTEEN_MINUTES,
    limit: options.limit,
    skipSuccessfulRequests: options.skipSuccessfulRequests ?? false,
    standardHeaders: 'draft-8', // بيرجّع هيدر RateLimit و RateLimit-Policy
    legacyHeaders: false,
    store: new ResilientRedisStore({ sendCommand, prefix: `rl:${options.prefix}:` }),
    handler: (_req, _res, next) => next(AppError.tooManyRequests(options.message)),
  });
}

// حد عام لكل الـ API
export const apiRateLimit = createLimiter({ prefix: 'api', limit: env.isProduction ? 300 : 1000 });

// حد أشد على login و register و refresh: ضد تخمين كلمات السر (Brute force)
// skipSuccessfulRequests: المحاولات الناجحة ما بتنحسب، بس الفاشلة
export const authRateLimit = createLimiter({
  prefix: 'auth',
  limit: env.isProduction ? 10 : 50,
  skipSuccessfulRequests: true,
  message: 'Too many failed attempts, please try again in 15 minutes',
});
