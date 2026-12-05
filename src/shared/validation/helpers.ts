import { AppError } from '../errors/app-error.ts';

// أدوات validation مشتركة بين كل الـ modules (بالمرحلة 4 بيحل محلها Zod)

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parseId(raw: unknown, label = 'id'): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw AppError.badRequest(`Invalid ${label}`);
  return id;
}

export function isPositiveIntArray(value: unknown): value is number[] {
  return Array.isArray(value) && value.every((v) => Number.isInteger(v) && v > 0);
}

export function throwIfErrors(errors: Record<string, string>): void {
  if (Object.keys(errors).length > 0) throw AppError.unprocessable('Validation failed', errors);
}
