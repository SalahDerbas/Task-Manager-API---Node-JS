import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '../generated/prisma/client.ts';
import { AppError } from '../shared/errors/app-error.ts';

interface PrismaErrorMeta {
  modelName?: string;
  target?: string[];
  driverAdapterError?: { cause?: { table?: string; constraint?: { fields?: string[]; index?: string } } };
}

// مع الـ driver adapter (Prisma 7) تفاصيل الـ unique constraint بتجي بـ driverAdapterError
// مثال: index = "categories_name_key" و table = "categories" ← الحقل هو "name"
function uniqueFields(meta: PrismaErrorMeta | undefined): string[] {
  if (meta?.target) return meta.target;
  const cause = meta?.driverAdapterError?.cause;
  if (cause?.constraint?.fields) return cause.constraint.fields;
  const index = cause?.constraint?.index;
  if (index && cause?.table) return [index.replace(`${cause.table}_`, '').replace(/_key$/, '')];
  return [];
}

// بيترجم أخطاء قاعدة البيانات المعروفة لأخطاء HTTP مفهومة (≈ QueryException بـ Laravel)
// قائمة الأكواد: https://www.prisma.io/docs/orm/reference/error-reference
function fromPrismaError(err: Prisma.PrismaClientKnownRequestError): AppError | undefined {
  const meta = err.meta as PrismaErrorMeta | undefined;
  const model = meta?.modelName ?? 'Resource';

  switch (err.code) {
    case 'P2002': {
      // unique constraint (≈ SQLSTATE 23505 / Duplicate entry)
      const fields = uniqueFields(meta);
      const details = Object.fromEntries(fields.map((f) => [f, `${f} has already been taken`]));
      return AppError.conflict(`${model} already exists`, fields.length ? details : undefined);
    }
    case 'P2025': // السجل المطلوب للتعديل أو الحذف مش موجود (≈ ModelNotFoundException)
      return AppError.notFound(`${model} not found`);
    case 'P2003': // foreign key
      return AppError.conflict('Related record does not exist or is still in use');
    default:
      return undefined;
  }
}

// ≈ app/Exceptions/Handler.php (أو withExceptions بـ bootstrap/app.php)
// Express بيعرف إنه error handler لأنه عنده 4 parameters بالضبط: (err, req, res, next)
export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  // JSON غلط بالـ body: بيرميه express.json() نفسه
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ success: false, error: { message: 'Invalid JSON' } });
    return;
  }

  const appError =
    err instanceof AppError
      ? err
      : err instanceof Prisma.PrismaClientKnownRequestError
        ? fromPrismaError(err)
        : undefined;

  if (appError) {
    res.status(appError.status).json({
      success: false,
      error: {
        message: appError.message,
        ...(appError.details !== undefined && { details: appError.details }),
      },
    });
    return;
  }

  console.error('Unexpected error:', err);
  res.status(500).json({ success: false, error: { message: 'Internal Server Error' } });
}
