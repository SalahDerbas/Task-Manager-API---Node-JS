import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.ts';
import type { Role } from '../../generated/prisma/client.ts';
import { logger } from '../../lib/logger.ts';
import { prisma } from '../../lib/prisma.ts';
import { queueWelcomeEmail } from '../../queues/mail.queue.ts';
import { AppError } from '../../shared/errors/app-error.ts';
import { hashPassword, verifyAgainstDummy, verifyPassword } from '../../shared/security/password.ts';
import { generateRefreshToken, hashToken, refreshTokenExpiry, signAccessToken } from '../../shared/security/tokens.ts';
import { withTimeout } from '../../shared/utils/with-timeout.ts';
import { userRepository } from '../users/user.repository.ts';
import type { LoginInput, RegisterInput } from './auth.schemas.ts';
import { refreshTokenRepository } from './refresh-token.repository.ts';

type Db = Parameters<typeof refreshTokenRepository.create>[1];

export interface AuthTokens {
  tokenType: 'Bearer';
  accessToken: string;
  expiresIn: number; // بالثواني
  refreshToken: string;
}

// بيطلّع access token جديد + refresh token جديد ومحفوظ بالـ DB
// familyId: إذا هو login جديد منعمل family جديدة، وإذا refresh منكمّل بنفس الـ family
async function issueTokens(user: { id: number; role: Role }, familyId: string, db: Db): Promise<AuthTokens> {
  const refreshToken = generateRefreshToken();

  await refreshTokenRepository.create(
    { tokenHash: hashToken(refreshToken), familyId, userId: user.id, expiresAt: refreshTokenExpiry() },
    db,
  );

  return {
    tokenType: 'Bearer',
    accessToken: await signAccessToken({ userId: user.id, role: user.role }),
    expiresIn: env.jwt.accessTtlMinutes * 60,
    refreshToken,
  };
}

const invalidRefresh = () => AppError.unauthorized('Invalid or expired refresh token');

export const authService = {
  // إيميل مكرر ← Prisma P2002 ← 409 من الـ error handler
  async register(input: RegisterInput) {
    const passwordHash = await hashPassword(input.password);
    const result = await prisma.$transaction(async (tx) => {
      const user = await userRepository.create({ name: input.name, email: input.email, passwordHash }, tx);
      const tokens = await issueTokens(user, randomUUID(), tx);
      return { user, tokens };
    });

    // بعد الـ transaction مش جوّاها: إذا انحط الـ job قبل الـ commit، الـ worker ممكن يدوّر على مستخدم لسا مش موجود
    // ≈ ->afterCommit() بـ Laravel
    // وإذا Redis واقف، التسجيل ما لازم يفشل بسبب إيميل ترحيب
    try {
      await withTimeout(queueWelcomeEmail(result.user.id), 2_000, 'Queueing the welcome email');
    } catch (error) {
      logger.warn({ userId: result.user.id, err: error }, 'Could not queue welcome email');
    }
    return result;
  },

  async login(input: LoginInput) {
    const found = await userRepository.findByEmailWithPassword(input.email);

    // نفس الرسالة ونفس الوقت تقريباً، سواء الإيميل مش موجود أو كلمة السر غلط
    // مشان المهاجم ما يعرف مين عنده حساب (User enumeration)
    const valid = found
      ? await verifyPassword(found.passwordHash, input.password)
      : await verifyAgainstDummy(input.password);
    if (!found || !valid) throw AppError.unauthorized('Invalid email or password');

    const { passwordHash: _hidden, ...user } = found;
    const tokens = await issueTokens(user, randomUUID(), prisma);
    return { user, tokens };
  },

  // Refresh token rotation: كل refresh بيلغي التوكن القديم وبيعطي واحد جديد
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const stored = await refreshTokenRepository.findByHash(hashToken(refreshToken));
    if (!stored) throw invalidRefresh();

    // التوكن ملغي من قبل (انعمله refresh أو logout) وحدا عم يستخدمه مرة تانية = ممكن يكون انسرق
    // منلغي كل توكنات هالجلسة (الـ family)، فالسارق والمستخدم الحقيقي بيضطروا يعملوا login
    if (stored.revokedAt) {
      await refreshTokenRepository.revokeFamily(stored.familyId);
      throw AppError.unauthorized('Refresh token has been revoked, please log in again');
    }
    if (stored.expiresAt <= new Date()) throw invalidRefresh();

    return prisma.$transaction(async (tx) => {
      const revoked = await refreshTokenRepository.revokeIfActive(stored.id, tx);
      if (!revoked) throw invalidRefresh(); // طلب تاني سبقنا بنفس اللحظة
      return issueTokens(stored.user, stored.familyId, tx);
    });
  },

  // بيلغي الجلسة الحالية (كل توكنات الـ family). دايماً بينجح، حتى لو التوكن غلط
  async logout(refreshToken: string): Promise<void> {
    const stored = await refreshTokenRepository.findByHash(hashToken(refreshToken));
    if (stored) await refreshTokenRepository.revokeFamily(stored.familyId);
  },
};
