import { type CanActivate, type ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request, Response } from 'express';
import { env } from '../../config/env.ts';
import type { AuthUser } from '../decorators/current-user.decorator.ts';
import { IS_PUBLIC } from '../decorators/public.decorator.ts';

interface AccessTokenPayload {
  sub?: string;
  role?: unknown;
}

// Guard = بيقرر إذا الطلب بيكمّل للـ controller أو لأ (true / false أو exception)
// ≈ middleware('auth:sanctum'). نفس شغل authenticate.ts بنسخة Express
//
// الفرق إنه الـ guard بيعرف لأي controller و method رايح الطلب (ExecutionContext)،
// فبيقدر يقرا الـ metadata تبع @Public(). الـ middleware بـ Express ما بيعرف هالشي
@Injectable()
export class JwtAuthGuard implements CanActivate {
  // Nest بيعطينا هدول لحاله (Dependency Injection): ما منعمل new لشي
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // إذا الـ method أو الـ controller كله معلّم @Public()، منمرّق بدون token
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const res = context.switchToHttp().getResponse<Response>();
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : undefined;

    if (!token) {
      res.setHeader('WWW-Authenticate', 'Bearer');
      throw new UnauthorizedException('Authentication required');
    }

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        algorithms: ['HS256'], // ⚠️ دايماً حدّد الخوارزمية
        issuer: env.jwt.issuer,
        audience: env.jwt.audience,
      });
    } catch (error) {
      const expired = error instanceof Error && error.name === 'TokenExpiredError';
      res.setHeader(
        'WWW-Authenticate',
        `Bearer error="invalid_token"${expired ? ', error_description="expired"' : ''}`,
      );
      throw new UnauthorizedException(expired ? 'Access token expired' : 'Invalid access token');
    }

    const id = Number(payload.sub);
    if (!Number.isInteger(id) || (payload.role !== 'admin' && payload.role !== 'user')) {
      throw new UnauthorizedException('Invalid access token');
    }
    req.user = { id, role: payload.role };
    return true;
  }
}
