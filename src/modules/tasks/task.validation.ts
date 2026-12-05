import { AppError } from '../../shared/errors/app-error.ts';
import { isObject, isPositiveIntArray, parseId, throwIfErrors } from '../../shared/validation/helpers.ts';
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type CreateTaskInput,
  type TaskFilters,
  type TaskPriority,
  type TaskStatus,
  type UpdateTaskInput,
} from './task.types.ts';

// Validation يدوي مؤقتاً (≈ Form Request). بالمرحلة 4 بيصير كل هالملف Zod schemas بأسطر قليلة

const isStatus = (v: unknown): v is TaskStatus => TASK_STATUSES.includes(v as TaskStatus);
const isPriority = (v: unknown): v is TaskPriority => TASK_PRIORITIES.includes(v as TaskPriority);

function parseDate(value: unknown): Date | undefined {
  if (typeof value !== 'string') return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function parseCreateTask(body: unknown): CreateTaskInput {
  if (!isObject(body)) throw AppError.unprocessable('Body must be a JSON object');

  const { title, description, status, priority, dueDate, categoryIds } = body;
  const errors: Record<string, string> = {};

  if (typeof title !== 'string' || title.trim().length < 3 || title.length > 200) {
    errors.title = 'title is required, 3 to 200 characters';
  }
  if (description !== undefined && typeof description !== 'string') {
    errors.description = 'description must be a string';
  }
  if (status !== undefined && !isStatus(status)) {
    errors.status = `status must be one of: ${TASK_STATUSES.join(', ')}`;
  }
  if (priority !== undefined && !isPriority(priority)) {
    errors.priority = `priority must be one of: ${TASK_PRIORITIES.join(', ')}`;
  }
  if (dueDate !== undefined && !parseDate(dueDate)) {
    errors.dueDate = 'dueDate must be an ISO date string, e.g. 2026-12-31T18:00:00Z';
  }
  if (categoryIds !== undefined && !isPositiveIntArray(categoryIds)) {
    errors.categoryIds = 'categoryIds must be an array of positive integers';
  }
  throwIfErrors(errors);

  return {
    title: (title as string).trim(),
    description: description as string | undefined,
    status: status as TaskStatus | undefined,
    priority: priority as TaskPriority | undefined,
    dueDate: parseDate(dueDate),
    categoryIds: categoryIds as number[] | undefined,
  };
}

export function parseUpdateTask(body: unknown): UpdateTaskInput {
  if (!isObject(body)) throw AppError.unprocessable('Body must be a JSON object');

  const allowed = ['title', 'description', 'status', 'priority', 'dueDate', 'categoryIds'];
  if (!allowed.some((key) => key in body)) {
    throw AppError.unprocessable(`Provide at least one field: ${allowed.join(', ')}`);
  }

  const { title, description, status, priority, dueDate, categoryIds } = body;
  const errors: Record<string, string> = {};

  if (title !== undefined && (typeof title !== 'string' || title.trim().length < 3 || title.length > 200)) {
    errors.title = 'title must be 3 to 200 characters';
  }
  if (description !== undefined && description !== null && typeof description !== 'string') {
    errors.description = 'description must be a string or null';
  }
  if (status !== undefined && !isStatus(status)) {
    errors.status = `status must be one of: ${TASK_STATUSES.join(', ')}`;
  }
  if (priority !== undefined && !isPriority(priority)) {
    errors.priority = `priority must be one of: ${TASK_PRIORITIES.join(', ')}`;
  }
  if (dueDate !== undefined && dueDate !== null && !parseDate(dueDate)) {
    errors.dueDate = 'dueDate must be an ISO date string or null';
  }
  if (categoryIds !== undefined && !isPositiveIntArray(categoryIds)) {
    errors.categoryIds = 'categoryIds must be an array of positive integers';
  }
  throwIfErrors(errors);

  return {
    title: typeof title === 'string' ? title.trim() : undefined,
    description: description as string | null | undefined,
    status: status as TaskStatus | undefined,
    priority: priority as TaskPriority | undefined,
    dueDate: dueDate === null ? null : parseDate(dueDate),
    categoryIds: categoryIds as number[] | undefined,
  };
}

export function parseTaskFilters(query: Record<string, unknown>): TaskFilters {
  const { status, priority, categoryId } = query;
  const errors: Record<string, string> = {};

  if (status !== undefined && !isStatus(status)) {
    errors.status = `status must be one of: ${TASK_STATUSES.join(', ')}`;
  }
  if (priority !== undefined && !isPriority(priority)) {
    errors.priority = `priority must be one of: ${TASK_PRIORITIES.join(', ')}`;
  }
  if (Object.keys(errors).length > 0) throw AppError.badRequest('Invalid filters', errors);

  return {
    status: status as TaskStatus | undefined,
    priority: priority as TaskPriority | undefined,
    categoryId: categoryId === undefined ? undefined : parseId(categoryId, 'categoryId'),
  };
}
