import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.ts';
import { PrismaClient } from '../generated/prisma/client.ts';

// نسخة وحدة من PrismaClient لكل التطبيق (Singleton عن طريق الـ module cache)
// ⚠️ لا تعمل new PrismaClient() بكل request: كل نسخة بتفتح connection pool جديد
// ≈ DB connection اللي بيديره Laravel عنك
const adapter = new PrismaPg({ connectionString: env.databaseUrl });

export const prisma = new PrismaClient({
  adapter,
  // الأخطاء المتوقعة (متل 404) بيترجمها الـ error handler، وغير المتوقعة بيسجّلها هو كمان
  log: ['warn'],
});
