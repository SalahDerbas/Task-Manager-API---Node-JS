import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.ts';
import { AppError } from '../shared/errors/app-error.ts';

// ≈ middleware('throttle:60,1') بـ Laravel
// ⚠️ العدّاد محفوظ بالـ memory: إذا شغّلت أكتر من نسخة من السيرفر، كل نسخة إلها عدّاد
// بالمرحلة 6 منخزّنه بـ Redis مشان يكون مشترك (≈ CACHE_STORE=redis)

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// حد عام لكل الـ API
export const apiRateLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: env.isProduction ? 300 : 1000,
  standardHeaders: 'draft-8', // بيرجّع هيدر RateLimit و RateLimit-Policy
  legacyHeaders: false,
  handler: (_req, _res, next) => next(AppError.tooManyRequests()),
});

// حد أشد على login و register و refresh: ضد تخمين كلمات السر (Brute force)
// skipSuccessfulRequests: المحاولات الناجحة ما بتنحسب، بس الفاشلة
export const authRateLimit = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: env.isProduction ? 10 : 50,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, _res, next) =>
    next(AppError.tooManyRequests('Too many failed attempts, please try again in 15 minutes')),
});
