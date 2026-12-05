import { AppError } from '../../shared/errors/app-error.ts';
import { isObject, throwIfErrors } from '../../shared/validation/helpers.ts';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.types.ts';

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function nameError(name: unknown): string | undefined {
  if (typeof name !== 'string' || name.trim().length < 2 || name.length > 50) {
    return 'name must be 2 to 50 characters';
  }
  return undefined;
}

export function parseCreateCategory(body: unknown): CreateCategoryInput {
  if (!isObject(body)) throw AppError.unprocessable('Body must be a JSON object');

  const { name, color } = body;
  const errors: Record<string, string> = {};

  const nameIssue = nameError(name);
  if (nameIssue) errors.name = nameIssue;
  if (color !== undefined && (typeof color !== 'string' || !HEX_COLOR.test(color))) {
    errors.color = 'color must be a hex color like #3b82f6';
  }
  throwIfErrors(errors);

  return { name: (name as string).trim(), color: color as string | undefined };
}

export function parseUpdateCategory(body: unknown): UpdateCategoryInput {
  if (!isObject(body)) throw AppError.unprocessable('Body must be a JSON object');

  const { name, color } = body;
  if (name === undefined && color === undefined) {
    throw AppError.unprocessable('Provide at least one field: name, color');
  }

  const errors: Record<string, string> = {};
  if (name !== undefined) {
    const nameIssue = nameError(name);
    if (nameIssue) errors.name = nameIssue;
  }
  if (color !== undefined && color !== null && (typeof color !== 'string' || !HEX_COLOR.test(color))) {
    errors.color = 'color must be a hex color like #3b82f6, or null';
  }
  throwIfErrors(errors);

  return {
    name: typeof name === 'string' ? name.trim() : undefined,
    color: color as string | null | undefined,
  };
}
