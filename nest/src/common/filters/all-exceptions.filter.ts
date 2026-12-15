import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import { ValidationException } from '../errors/validation.exception.ts';
import { formatIssues } from '../pipes/zod-validation.pipe.ts';

// ≈ app/Exceptions/Handler.php، وهو نفس دور errorHandler بنسخة Express
// @Catch() بدون شي = بيلقط كل الأخطاء. بيتسجّل مرة وحدة بـ AppModule (APP_FILTER)
//
// الفرق: Nest عنده filter افتراضي بيرجّع { statusCode, message }. هون منبدّله بشكلنا الموحّد:
// { success: false, error: { message, details? } }

interface ErrorBody {
  status: number;
  message: string;
  details?: unknown;
}

interface PrismaErrorMeta {
  modelName?: string;
  target?: string[];
  driverAdapterError?: { cause?: { table?: string; constraint?: { fields?: string[]; index?: string } } };
}

function uniqueFields(meta: PrismaErrorMeta | undefined): string[] {
  if (meta?.target) return meta.target;
  const cause = meta?.driverAdapterError?.cause;
  if (cause?.constraint?.fields) return cause.constraint.fields;
  const index = cause?.constraint?.index;
  if (index && cause?.table) return [index.replace(`${cause.table}_`, '').replace(/_key$/, '')];
  return [];
}

// نفس ترجمة أخطاء Prisma تبع نسخة Express
function fromPrisma(err: Prisma.PrismaClientKnownRequestError): ErrorBody | undefined {
  const meta = err.meta as PrismaErrorMeta | undefined;
  const model = meta?.modelName ?? 'Resource';
  switch (err.code) {
    case 'P2002': {
      const fields = uniqueFields(meta);
      const details = Object.fromEntries(fields.map((f) => [f, `${f} has already been taken`]));
      return { status: 409, message: `${model} already exists`, ...(fields.length && { details }) };
    }
    case 'P2025':
      return { status: 404, message: `${model} not found` };
    case 'P2003':
      return { status: 409, message: 'Related record does not exist or is still in use' };
    default:
      return undefined;
  }
}

// HttpException.getResponse() ممكن يكون نص، أو object فيه message (نص أو array)
function messageOf(exception: HttpException): string {
  const response = exception.getResponse();
  if (typeof response === 'string') return response;
  const message = (response as { message?: unknown }).message;
  if (Array.isArray(message)) return message.join(', ');
  return typeof message === 'string' ? message : exception.message;
}

function toErrorBody(exception: unknown): ErrorBody | undefined {
  if (exception instanceof ValidationException) {
    return { status: exception.getStatus(), message: exception.message, details: exception.details };
  }
  if (exception instanceof ThrottlerException) {
    return { status: 429, message: 'Too many requests, please try again later' };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    // body-parser: JSON مكسور بيوصل كـ BadRequestException فيه رسالة تقنية طويلة
    if (status === 400 && exception.cause instanceof SyntaxError) return { status, message: 'Invalid JSON' };
    return { status, message: messageOf(exception) };
  }
  if (exception instanceof z.ZodError) {
    return { status: 422, message: 'Validation failed', details: formatIssues(exception) };
  }
  if (exception instanceof Prisma.PrismaClientKnownRequestError) return fromPrisma(exception);
  return undefined;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exceptions');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const known = toErrorBody(exception);

    if (known) {
      res.status(known.status).json({
        success: false,
        error: { message: known.message, ...(known.details !== undefined && { details: known.details }) },
      });
      return;
    }

    // خطأ ما توقعناه = bug: منسجّله كامل، وبالـ production ما منعرض التفاصيل أبداً
    this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      success: false,
      error: {
        message: 'Internal Server Error',
        ...(!env.isProduction &&
          exception instanceof Error && { debug: { message: exception.message, stack: exception.stack } }),
      },
    });
  }
}
