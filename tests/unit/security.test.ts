import { SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/shared/security/password.ts';
import {
  generateRefreshToken,
  hashToken,
  signAccessToken,
  verifyAccessToken,
} from '../../src/shared/security/tokens.ts';

describe('passwords (Argon2id)', () => {
  it('hashes a password and verifies it', async () => {
    const hash = await hashPassword('Passw0rd1');
    expect(hash).toMatch(/^\$argon2id\$/); // نفس صيغة PASSWORD_ARGON2ID بـ PHP
    expect(await verifyPassword(hash, 'Passw0rd1')).toBe(true);
    expect(await verifyPassword(hash, 'wrong')).toBe(false);
  });

  it('gives a different hash every time (random salt)', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'));
  });

  it('returns false instead of throwing for a broken hash', async () => {
    expect(await verifyPassword('not-a-hash', 'x')).toBe(false);
  });
});

describe('access tokens (JWT)', () => {
  it('signs a token and reads it back', async () => {
    const token = await signAccessToken({ userId: 7, role: 'admin' });
    const payload = await verifyAccessToken(token);
    expect(payload).toMatchObject({ userId: 7, role: 'admin' });
  });

  it('rejects a token that was changed', async () => {
    const token = await signAccessToken({ userId: 7, role: 'user' });
    const [header, , signature] = token.split('.');
    const fakePayload = Buffer.from(JSON.stringify({ sub: '1', role: 'admin' })).toString('base64url');
    expect(await verifyAccessToken(`${header}.${fakePayload}.${signature}`)).toBe('invalid');
  });

  it('rejects a token signed with another secret', async () => {
    const token = await new SignJWT({ role: 'admin' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('1')
      .sign(new TextEncoder().encode('another-secret-another-secret-another'));
    expect(await verifyAccessToken(token)).toBe('invalid');
  });

  it('reports an expired token as expired', async () => {
    const token = await new SignJWT({ role: 'user' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('1')
      .setIssuer('task-manager-api')
      .setAudience('task-manager-clients')
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(new TextEncoder().encode(process.env.JWT_ACCESS_SECRET));
    expect(await verifyAccessToken(token)).toBe('expired');
  });
});

describe('refresh tokens', () => {
  it('are random and long', () => {
    const a = generateRefreshToken();
    expect(a).not.toBe(generateRefreshToken());
    expect(a.length).toBeGreaterThanOrEqual(60);
  });

  it('are stored as a SHA-256 hash, never as the token itself', () => {
    const token = generateRefreshToken();
    expect(hashToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashToken(token)).toBe(hashToken(token));
  });
});
