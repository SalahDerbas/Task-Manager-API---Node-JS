import { createHash, randomBytes } from 'node:crypto';
import { errors, jwtVerify, SignJWT } from 'jose';
import { env } from '../../config/env.ts';
import type { Role } from '../../generated/prisma/client.ts';

// نوعين من التوكنات:
// 1) Access token: JWT قصير العمر (15 دقيقة). موقّع، فالسيرفر بيتحقق منه بدون ما يسأل قاعدة البيانات
// 2) Refresh token: نص عشوائي طويل العمر (30 يوم). محفوظ (الـ hash تبعه) بقاعدة البيانات، فمنقدر نلغيه
// ≈ Sanctum بيستخدم توكن واحد محفوظ بالـ DB. هون منقسمها لتنين: سرعة + قدرة على الإلغاء

export interface AccessTokenPayload {
  userId: number;
  role: Role;
}

const secretKey = new TextEncoder().encode(env.jwt.accessSecret);

export async function signAccessToken({ userId, role }: AccessTokenPayload): Promise<string> {
  return new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(userId))
    .setIssuer(env.jwt.issuer)
    .setAudience(env.jwt.audience)
    .setIssuedAt()
    .setExpirationTime(`${env.jwt.accessTtlMinutes}m`)
    .sign(secretKey);
}

export type AccessTokenError = 'expired' | 'invalid';

export async function verifyAccessToken(
  token: string,
): Promise<AccessTokenPayload | AccessTokenError> {
  try {
    const { payload } = await jwtVerify(token, secretKey, {
      algorithms: ['HS256'], // ⚠️ دايماً حدّد الخوارزمية، مشان ما حدا يبعت توكن بـ alg: none
      issuer: env.jwt.issuer,
      audience: env.jwt.audience,
    });
    const userId = Number(payload.sub);
    const role = payload.role;
    if (!Number.isInteger(userId) || (role !== 'admin' && role !== 'user')) return 'invalid';
    return { userId, role };
  } catch (err) {
    return err instanceof errors.JWTExpired ? 'expired' : 'invalid';
  }
}

// 48 byte عشوائي = 64 حرف base64url. مستحيل تخمينه
export function generateRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

// منخزّن SHA-256 للتوكن، مش التوكن نفسه (متل كلمة السر بس أسرع، لأن التوكن عشوائي أصلاً)
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function refreshTokenExpiry(): Date {
  return new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
}
