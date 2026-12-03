import { AppError } from '../../shared/errors/app-error.ts';
import {
  TASK_STATUSES,
  type CreateTaskInput,
  type TaskFilters,
  type TaskStatus,
  type UpdateTaskInput,
} from './task.types.ts';

// Validation يدوي مؤقتاً (≈ Form Request). بالمرحلة 4 بيصير كل هالملف Zod schemas بأسطر قليلة

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStatus(value: unknown): value is TaskStatus {
  return TASK_STATUSES.includes(value as TaskStatus);
}

export function parseId(raw: unknown): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw AppError.badRequest('Invalid task id');
  return id;
}

export function parseCreateTask(body: unknown): CreateTaskInput {
  if (!isObject(body)) throw AppError.unprocessable('Body must be a JSON object');

  const errors: Record<string, string> = {};
  const { title, status } = body;

  if (typeof title !== 'string' || title.trim().length < 3) {
    errors.title = 'title is required and must be at least 3 characters';
  }
  if (status !== undefined && !isStatus(status)) {
    errors.status = `status must be one of: ${TASK_STATUSES.join(', ')}`;
  }
  if (Object.keys(errors).length > 0) throw AppError.unprocessable('Validation failed', errors);

  return { title: (title as string).trim(), status: status as TaskStatus | undefined };
}

export function parseUpdateTask(body: unknown): UpdateTaskInput {
  if (!isObject(body)) throw AppError.unprocessable('Body must be a JSON object');

  const errors: Record<string, string> = {};
  const { title, status } = body;

  if (title === undefined && status === undefined) {
    throw AppError.unprocessable('Provide at least one field: title or status');
  }
  if (title !== undefined && (typeof title !== 'string' || title.trim().length < 3)) {
    errors.title = 'title must be at least 3 characters';
  }
  if (status !== undefined && !isStatus(status)) {
    errors.status = `status must be one of: ${TASK_STATUSES.join(', ')}`;
  }
  if (Object.keys(errors).length > 0) throw AppError.unprocessable('Validation failed', errors);

  return {
    title: typeof title === 'string' ? title.trim() : undefined,
    status: status as TaskStatus | undefined,
  };
}

export function parseTaskFilters(query: Record<string, unknown>): TaskFilters {
  const { status } = query;
  if (status === undefined) return {};
  if (!isStatus(status)) {
    throw AppError.badRequest(`status must be one of: ${TASK_STATUSES.join(', ')}`);
  }
  return { status };
}
