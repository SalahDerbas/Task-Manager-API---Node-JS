import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../shared/errors/app-error.ts';

// بيتسجّل بعد كل الـ routes: إذا وصل الطلب لهون، يعني ما في route طابقه
export function notFound(req: Request, _res: Response, next: NextFunction): void {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}
