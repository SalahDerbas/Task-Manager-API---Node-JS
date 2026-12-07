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

  // ≈ config/cors.php: الـ frontends المسموح إلها تحكي مع الـ API، مفصولة بفاصلة
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5173')
    .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean)),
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
} as const;
