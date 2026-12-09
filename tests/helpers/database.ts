import { rm } from 'node:fs/promises';
import { env } from '../../src/config/env.ts';
import { prisma } from '../../src/lib/prisma.ts';
import { redis } from '../../src/lib/redis.ts';

// ≈ RefreshDatabase بين كل test والتاني: كل test بيبلّش بقاعدة بيانات فاضية
// TRUNCATE أسرع بكتير من إعادة الـ migrations، و RESTART IDENTITY بيرجّع الـ ids تبلّش من 1
export async function resetDatabase(): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "attachments", "_CategoryToTask", "tasks", "categories", "refresh_tokens", "users" RESTART IDENTITY CASCADE',
  );
  // الـ cache والـ queues بقاعدة Redis تبع الاختبارات بس (رقم 1)
  await redis.flushdb().catch(() => undefined);
  await rm(env.uploadsDir, { recursive: true, force: true });
}
