import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../generated/prisma/client.ts';
import { AppError } from '../shared/errors/app-error.ts';

// ≈ middleware('can:...') أو middleware('role:admin')
// بيشتغل بعد authenticate. الاستخدام: router.post('/', authorize('admin'), controller.store)
export function authorize(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) throw AppError.unauthorized();
    if (!roles.includes(req.user.role)) throw AppError.forbidden();
    next();
  };
}
