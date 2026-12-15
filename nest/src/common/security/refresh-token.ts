import { createHash, randomBytes } from 'node:crypto';
import { env } from '../../config/env.ts';

// نفس منطق نسخة Express: نص عشوائي طويل، ومنخزّن الـ SHA-256 تبعه بس
export function generateRefreshToken(): string {
  return randomBytes(48).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function refreshTokenExpiry(): Date {
  return new Date(Date.now() + env.refreshTokenTtlDays * 24 * 60 * 60 * 1000);
}
