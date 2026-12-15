import { createParamDecorator, type ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { Role } from '../../generated/prisma/client.ts';

export interface AuthUser {
  id: number;
  role: Role;
}

// ≈ $request->user(). الاستخدام:  me(@CurrentUser() user: AuthUser)
// بـ Express كنا نكتب currentUser(req) جوّا الـ controller
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): AuthUser => {
  const req = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
  if (!req.user) throw new UnauthorizedException('Authentication required');
  return req.user;
});
