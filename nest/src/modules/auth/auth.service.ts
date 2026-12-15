import { randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { hashPassword, verifyAgainstDummy, verifyPassword } from '../../common/security/password.ts';
import { generateRefreshToken, hashToken, refreshTokenExpiry } from '../../common/security/refresh-token.ts';
import { env } from '../../config/env.ts';
import type { Prisma, Role } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../prisma/prisma.service.ts';
import { UsersRepository } from '../users/users.repository.ts';
import type { LoginInput, RegisterInput } from './auth.schemas.ts';
import { RefreshTokensRepository } from './refresh-tokens.repository.ts';

export interface AuthTokens {
  tokenType: 'Bearer';
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
}

const invalidRefresh = () => new UnauthorizedException('Invalid or expired refresh token');

// نفس منطق auth.service.ts بنسخة Express. الفرق الوحيد إنه الـ dependencies جاية من الـ constructor
// بدل ما تكون import مباشر. هيك Nest بيعرف شو بيحتاج كل class وبيعطيه ياه (≈ Laravel Service Container)
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly users: UsersRepository,
    private readonly refreshTokens: RefreshTokensRepository,
  ) {}

  // ⚠️ ما في إيميل ترحيب هون: نسخة Nest ما فيها queues (شوف README، قسم "شو ما نقلناه")
  async register(input: RegisterInput) {
    const passwordHash = await hashPassword(input.password);
    return this.prisma.$transaction(async (tx) => {
      const user = await this.users.create({ name: input.name, email: input.email, passwordHash }, tx);
      const tokens = await this.issueTokens(user, randomUUID(), tx);
      return { user, tokens };
    });
  }

  async login(input: LoginInput) {
    const found = await this.users.findByEmailWithPassword(input.email);
    const valid = found
      ? await verifyPassword(found.passwordHash, input.password)
      : await verifyAgainstDummy(input.password);
    if (!found || !valid) throw new UnauthorizedException('Invalid email or password');

    const { passwordHash: _hidden, ...user } = found;
    const tokens = await this.issueTokens(user, randomUUID(), this.prisma);
    return { user, tokens };
  }

  // Refresh token rotation + كشف إعادة الاستعمال (نفس Express)
  async refresh(refreshToken: string): Promise<AuthTokens> {
    const stored = await this.refreshTokens.findByHash(hashToken(refreshToken));
    if (!stored) throw invalidRefresh();

    if (stored.revokedAt) {
      await this.refreshTokens.revokeFamily(stored.familyId);
      throw new UnauthorizedException('Refresh token has been revoked, please log in again');
    }
    if (stored.expiresAt <= new Date()) throw invalidRefresh();

    return this.prisma.$transaction(async (tx) => {
      const revoked = await this.refreshTokens.revokeIfActive(stored.id, tx);
      if (!revoked) throw invalidRefresh();
      return this.issueTokens(stored.user, stored.familyId, tx);
    });
  }

  async logout(refreshToken: string): Promise<void> {
    const stored = await this.refreshTokens.findByHash(hashToken(refreshToken));
    if (stored) await this.refreshTokens.revokeFamily(stored.familyId);
  }

  // private: ما حدا برّا الـ class بيقدر يناديها
  private async issueTokens(
    user: { id: number; role: Role },
    familyId: string,
    db: Prisma.TransactionClient,
  ): Promise<AuthTokens> {
    const refreshToken = generateRefreshToken();
    await this.refreshTokens.create(
      { tokenHash: hashToken(refreshToken), familyId, userId: user.id, expiresAt: refreshTokenExpiry() },
      db,
    );

    return {
      tokenType: 'Bearer',
      // JwtService جاي من @nestjs/jwt (≈ مكتبة jose اللي استعملناها بـ Express)
      // السر والمدة والـ issuer متسجلين مرة وحدة بـ AuthModule
      accessToken: await this.jwt.signAsync({ role: user.role }, { subject: String(user.id) }),
      expiresIn: env.jwt.accessTtlMinutes * 60,
      refreshToken,
    };
  }
}
