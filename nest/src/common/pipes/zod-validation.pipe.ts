import type { ArgumentMetadata, PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { ValidationException } from '../errors/validation.exception.ts';

// Pipe = دالة بتشتغل على قيمة الـ parameter قبل ما توصل للـ controller: بتحوّلها أو بترفضها
// ≈ FormRequest بـ Laravel: إذا البيانات غلط، الـ controller ما بيشتغل أصلاً
//
// بـ Express كنا نكتب parse(schema, req.body) جوّا كل controller.
// هون منكتبه بالـ signature:  create(@Body(zodBody(createTaskSchema)) input: CreateTaskInput)
//
// Nest عادةً بيستعمل class-validator مع DTO classes (@IsString() @MinLength(3)...).
// نحنا مكمّلين بـ Zod مشان نستعمل نفس الـ schemas تبع نسخة Express حرفياً
export class ZodValidationPipe<S extends z.ZodType> implements PipeTransform<unknown, z.output<S>> {
  constructor(
    private readonly schema: S,
    private readonly status: 400 | 422 = 422,
  ) {}

  // metadata.data = اسم الـ parameter إذا انكتب، متل @Param('id') ← 'id'
  transform(value: unknown, metadata: ArgumentMetadata): z.output<S> {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw new ValidationException(formatIssues(result.error, metadata.data), this.status);
  }
}

// نفس الصيغة تبع Express: { field: 'أول رسالة' }
// field: إذا الخطأ على القيمة كلها (مش على حقل جوّاها)، منستعمل اسم الـ parameter (مثلاً 'id')
export function formatIssues(error: z.ZodError, field = 'body'): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : field;
    details[key] ??= issue.message;
  }
  return details;
}

// اختصارات: الـ body غلط = 422، والـ query أو الـ URL غلط = 400 (متل نسخة Express)
export const zodBody = <S extends z.ZodType>(schema: S) => new ZodValidationPipe(schema, 422);
export const zodQuery = <S extends z.ZodType>(schema: S) => new ZodValidationPipe(schema, 400);

// ≈ Route::get('/tasks/{id}')->whereNumber('id')
// Nest فيه ParseIntPipe جاهز، بس هيك الرسالة والصيغة نفسها تبع Express
export const IdParam = new ZodValidationPipe(
  z.coerce.number({ error: 'id must be a number' }).int().positive('id must be a positive integer'),
  400,
);
