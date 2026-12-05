import { z } from 'zod';
import { AppError } from '../errors/app-error.ts';

// ≈ $request->validate($rules) بـ Laravel
// بيرجّع البيانات بعد التحقق والتنظيف (trim و coerce و default)، ونوعها محسوب من الـ schema لحاله
// وأي حقل مش معرّف بالـ schema بينشال (≈ $request->validated())
export function parse<S extends z.ZodType>(schema: S, data: unknown, status: 400 | 422 = 422): z.output<S> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  throw new AppError(status, 'Validation failed', formatIssues(result.error));
}

// بيحوّل أخطاء Zod لنفس الصيغة اللي اتفقنا عليها: { field: 'message' }
// أول رسالة لكل حقل بس، متل $errors->first('field')
export function formatIssues(error: z.ZodError): Record<string, string> {
  const details: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length > 0 ? issue.path.join('.') : 'body';
    details[key] ??= issue.message;
  }
  return details;
}

// Schemas مشتركة بين كل الـ modules
export const idParamSchema = z.object({
  id: z.coerce.number({ error: 'id must be a number' }).int().positive('id must be a positive integer'),
});
