import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../config/env.ts';
import { Prisma } from '../generated/prisma/client.ts';
import { AppError } from '../shared/errors/app-error.ts';
import { formatIssues } from '../shared/validation/parse.ts';

// ≈ app/Exceptions/Handler.php: مكان واحد بيحوّل أي خطأ لرد JSON بنفس الصيغة
// الترتيب: أخطاءنا ← أخطاء Zod ← أخطاء Prisma ← أخطاء Express/body-parser ← أي شي تاني = 500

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

// ≈ QueryException بـ Laravel. قائمة الأكواد: https://www.prisma.io/docs/orm/reference/error-reference
function fromPrismaError(err: Prisma.PrismaClientKnownRequestError): AppError | undefined {
  const meta = err.meta as PrismaErrorMeta | undefined;
  const model = meta?.modelName ?? 'Resource';

  switch (err.code) {
    case 'P2002': {
      const fields = uniqueFields(meta);
      const details = Object.fromEntries(fields.map((f) => [f, `${f} has already been taken`]));
      return AppError.conflict(`${model} already exists`, fields.length ? details : undefined);
    }
    case 'P2025':
      return AppError.notFound(`${model} not found`);
    case 'P2003':
      return AppError.conflict('Related record does not exist or is still in use');
    default:
      return undefined;
  }
}

// أخطاء express.json() (body-parser) فيها status و type و expose
interface HttpLikeError {
  status: number;
  type?: string;
  expose?: boolean;
  message: string;
}

function isHttpLikeError(err: unknown): err is HttpLikeError {
  return typeof err === 'object' && err !== null && typeof (err as HttpLikeError).status === 'number';
}

function fromHttpLikeError(err: HttpLikeError): AppError {
  if (err.type === 'entity.parse.failed') return AppError.badRequest('Invalid JSON');
  if (err.type === 'entity.too.large') return new AppError(413, 'Request body is too large');
  // expose = الرسالة آمنة للعرض (أخطاء 4xx). غير هيك منخبّي التفاصيل
  return new AppError(err.status, err.expose ? err.message : 'Request failed');
}

// أخطاء multer (رفع الملفات) ≈ أخطاء 'max:2048' و 'file' بالـ validation
function fromMulterError(err: multer.MulterError): AppError {
  switch (err.code) {
    case 'LIMIT_FILE_SIZE':
      return AppError.payloadTooLarge('File is too large');
    case 'LIMIT_UNEXPECTED_FILE':
      return AppError.badRequest(`Unexpected file field "${err.field}"`);
    default:
      return AppError.badRequest(err.message);
  }
}

function toAppError(err: unknown): AppError | undefined {
  if (err instanceof AppError) return err;
  if (err instanceof multer.MulterError) return fromMulterError(err);
  if (err instanceof z.ZodError) return AppError.unprocessable('Validation failed', formatIssues(err));
  if (err instanceof Prisma.PrismaClientKnownRequestError) return fromPrismaError(err);
  if (isHttpLikeError(err) && err.status >= 400 && err.status < 500) return fromHttpLikeError(err);
  return undefined;
}

// Express بيعرف إنه error handler لأنه عنده 4 parameters بالضبط: (err, req, res, next)
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const appError = toAppError(err);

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

  // خطأ غير متوقع = bug. منسجّله كامل، ومنرجّع للمستخدم رسالة عامة
  // ≈ APP_DEBUG: بالتطوير منعرض الرسالة والـ stack، وبالـ production لأ أبداً
  // req.log = logger فيه الـ request id، فبتلاقي هالخطأ مع باقي الـ logs تبع نفس الـ request
  req.log.error({ err }, `Unexpected error on ${req.method} ${req.originalUrl}`);
  res.status(500).json({
    success: false,
    error: {
      message: 'Internal Server Error',
      ...(!env.isProduction && err instanceof Error && { debug: { message: err.message, stack: err.stack } }),
    },
  });
}
