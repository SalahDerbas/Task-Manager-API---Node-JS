import { type CanActivate, type ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Role } from '../../generated/prisma/client.ts';
import type { AuthUser } from '../decorators/current-user.decorator.ts';
import { ROLES } from '../decorators/roles.decorator.ts';

// ≈ authorize('admin') بنسخة Express، أو Gate::authorize() بـ Laravel
// بيشتغل بعد JwtAuthGuard (الترتيب حسب تسجيلهم بـ AppModule)، فـ req.user صار موجود
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) return true; // الـ method ما عليه @Roles: أي مستخدم مسجّل

    const user = context.switchToHttp().getRequest<Request & { user?: AuthUser }>().user;
    if (!user || !roles.includes(user.role)) {
      throw new ForbiddenException('You do not have permission to perform this action');
    }
    return true;
  }
}
