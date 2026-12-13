import { prisma } from '../lib/prisma.ts';

// الـ refresh tokens الملغية منخليها أسبوع قبل ما نمسحها
// ليش؟ إذا حدا رجع استخدم توكن ملغي (يعني ممكن يكون مسروق)، منكشفه ومنلغي كل الجلسة
// لو مسحناه فوراً، الطلب كان رح يرجع "توكن مش موجود" بس، وما منعرف إنه في محاولة سرقة
const KEEP_REVOKED_DAYS = 7;

// ≈ php artisan sanctum:prune-expired بـ Laravel
export async function processTokenCleanup(): Promise<string> {
  const now = new Date();
  const revokedBefore = new Date(now.getTime() - KEEP_REVOKED_DAYS * 24 * 60 * 60 * 1000);

  const { count } = await prisma.refreshToken.deleteMany({
    where: { OR: [{ expiresAt: { lt: now } }, { revokedAt: { lt: revokedBefore } }] },
  });
  return `deleted ${count} expired or old revoked refresh token(s)`;
}
