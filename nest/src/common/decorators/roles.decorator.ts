import { SetMetadata } from '@nestjs/common';
import type { Role } from '../../generated/prisma/client.ts';

// ≈ ->middleware('role:admin') أو Gate. الاستخدام فوق الـ method:  @Roles('admin')
// SetMetadata بيلزّق معلومة على الـ method، والـ RolesGuard بيقراها
export const ROLES = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);
