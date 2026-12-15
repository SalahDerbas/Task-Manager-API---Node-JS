import { z } from 'zod';

// نفس فكرة نسخة Express: منتحقق من .env أول ما يقلع التطبيق، وإذا في شي ناقص ما بيقلع أصلاً
// بـ Nest في كمان @nestjs/config (ConfigModule + ConfigService)، بس هاد الملف أبسط وبيعطي نفس النتيجة
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  DATABASE_URL: z
    .string({ error: 'DATABASE_URL is required' })
    .regex(/^postgres(ql)?:\/\//, 'DATABASE_URL must start with postgresql://'),
  JWT_ACCESS_SECRET: z
    .string({ error: 'JWT_ACCESS_SECRET is required' })
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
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
  const problems = parsed.error.issues.map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`).join('\n');
  throw new Error(`Invalid environment variables:\n${problems}`);
}
const data = parsed.data;

export const env = {
  nodeEnv: data.NODE_ENV,
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  port: data.PORT,
  databaseUrl: data.DATABASE_URL,
  corsOrigins: data.CORS_ORIGINS,
  jwt: {
    accessSecret: data.JWT_ACCESS_SECRET,
    accessTtlMinutes: data.JWT_ACCESS_TTL_MINUTES,
    // نفس قيم نسخة Express: الـ token اللي بيطلع من وحدة بيقبله التانية (إذا السر نفسه)
    issuer: 'task-manager-api',
    audience: 'task-manager-clients',
  },
  refreshTokenTtlDays: data.REFRESH_TOKEN_TTL_DAYS,
} as const;
