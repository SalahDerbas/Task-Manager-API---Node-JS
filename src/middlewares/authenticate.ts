import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../shared/errors/app-error.ts';
import { verifyAccessToken } from '../shared/security/tokens.ts';

// ≈ middleware('auth:sanctum')
// بيقرأ "Authorization: Bearer <token>"، بيتحقق من التوقيع والصلاحية، وبيحط req.user
// ما بيسأل قاعدة البيانات: التوكن موقّع، فإذا التوقيع صح منثق بمحتواه لحد ما ينتهي (15 دقيقة)
export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice('Bearer '.length).trim() : undefined;

  if (!token) {
    res.setHeader('WWW-Authenticate', 'Bearer');
    throw AppError.unauthorized('Authentication required');
  }

  const result = await verifyAccessToken(token);
  if (result === 'expired') {
    res.setHeader('WWW-Authenticate', 'Bearer error="invalid_token", error_description="expired"');
    throw AppError.unauthorized('Access token expired');
  }
  if (result === 'invalid') {
    res.setHeader('WWW-Authenticate', 'Bearer error="invalid_token"');
    throw AppError.unauthorized('Invalid access token');
  }

  req.user = { id: result.userId, role: result.role };
  next();
}

// ≈ $request->user(): بالـ controllers اللي ورا authenticate، المستخدم أكيد موجود
export function currentUser(req: Request): NonNullable<Request['user']> {
  if (!req.user) throw AppError.unauthorized();
  return req.user;
}
