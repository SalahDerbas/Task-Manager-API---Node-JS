import path from 'node:path';
import { z } from 'zod';

// ≈ config/*.php + .env، بس مع validation: إذا أي متغير ناقص أو غلط، السيرفر ما بيقلع أصلاً (Fail fast)
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z
    .string({ error: 'DATABASE_URL is required' })
    .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL must start with postgresql://'),

  // ≈ APP_KEY: سر توقيع الـ access tokens. لازم يكون طويل وعشوائي، وما ينرفع على git أبداً
  JWT_ACCESS_SECRET: z
    .string({ error: 'JWT_ACCESS_SECRET is required' })
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),

  // ≈ config/filesystems.php: وين منخزّن الملفات المرفوعة (نسبةً لمجلد المشروع)
  UPLOADS_DIR: z.string().default('storage/uploads'),
  // ≈ APP_URL: مشان نبني روابط كاملة للصور
  APP_URL: z.url().default('http://localhost:3000'),

  // ≈ TrustProxies middleware: كم proxy قدام التطبيق (Nginx، load balancer، Docker...)
  // 0 = ولا واحد (طلب مباشر). 1 = في واحد قدامنا، فمنصدّق أول قيمة بـ X-Forwarded-For
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),

  // ≈ LOG_LEVEL بـ Laravel. بالاختبارات منسكّت الـ logs مشان ما يملوا الشاشة
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),

  // ≈ config/database.php → redis: للـ cache والـ queues
  REDIS_URL: z
    .string()
    .regex(/^rediss?:\/\//, 'REDIS_URL must start with redis://')
    .default('redis://localhost:6379'),
  // ≈ CACHE_TTL: كم ثانية بتضل البيانات بالـ cache
  CACHE_TTL_SECONDS: z.coerce.number().int().min(1).max(86_400).default(300),

  // ≈ config/mail.php: بالتطوير منستخدم Mailpit (بيلقط كل الإيميلات وبيعرضها على http://localhost:8025)
  SMTP_HOST: z.string().default('localhost'),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().default('Task Manager <no-reply@task-manager.local>'),

  // ≈ $schedule->hourly(): كل قديش منفحص المهام اللي موعدها قرّب (صيغة cron)
  REMINDER_CRON: z.string().default('0 * * * *'),
  // ≈ $schedule->daily()->at('03:00'): تنظيف الـ refresh tokens القديمة
  CLEANUP_CRON: z.string().default('0 3 * * *'),

  // ≈ config/cors.php: الـ frontends المسموح إلها تحكي مع الـ API، مفصولة بفاصلة
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
  process.exit(1);
}

const data = parsed.data;

export const env = {
  nodeEnv: data.NODE_ENV,
  port: data.PORT,
  databaseUrl: data.DATABASE_URL,
  isProduction: data.NODE_ENV === 'production',
  jwt: {
    accessSecret: data.JWT_ACCESS_SECRET,
    accessTtlMinutes: data.JWT_ACCESS_TTL_MINUTES,
    issuer: 'task-manager-api',
    audience: 'task-manager-clients',
  },
  refreshTokenTtlDays: data.REFRESH_TOKEN_TTL_DAYS,
  corsOrigins: data.CORS_ORIGINS,
  uploadsDir: path.resolve(data.UPLOADS_DIR),
  appUrl: data.APP_URL.replace(/\/$/, ''),
  isTest: data.NODE_ENV === 'test',
  trustProxy: data.TRUST_PROXY,
  logLevel: data.LOG_LEVEL ?? (data.NODE_ENV === 'test' ? 'silent' : 'info'),
  redisUrl: data.REDIS_URL,
  cacheTtlSeconds: data.CACHE_TTL_SECONDS,
  mail: {
    host: data.SMTP_HOST,
    port: data.SMTP_PORT,
    user: data.SMTP_USER,
    password: data.SMTP_PASSWORD,
    from: data.MAIL_FROM,
  },
  reminderCron: data.REMINDER_CRON,
  cleanupCron: data.CLEANUP_CRON,
} as const;
