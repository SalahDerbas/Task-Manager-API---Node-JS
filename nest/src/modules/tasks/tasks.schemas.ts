// نفس ملف task.schemas.ts تبع نسخة Express (منسوخ). بس الأنواع صارت بآخر الملف
import { z } from 'zod';
import { paginationSchema } from '../../common/http/pagination.ts';
import { TaskPriority, TaskStatus } from '../../generated/prisma/client.ts';

// ≈ StoreTaskRequest و UpdateTaskRequest بـ Laravel، بس بملف واحد
// الـ enums جاية من Prisma مباشرة: إذا ضفت حالة جديدة بالـ schema.prisma، الـ validation بيعرف فيها لحاله

const title = z.string().trim().min(3, 'title must be at least 3 characters').max(200);
const description = z.string().trim().max(2000);
const status = z.enum(TaskStatus);
const priority = z.enum(TaskPriority);

// ISO 8601 متل 2026-12-31T18:00:00Z أو 2026-12-31T21:00:00+03:00، وبيتحوّل لـ Date
const dueDate = z.iso
  .datetime({ offset: true, error: 'dueDate must be an ISO date, e.g. 2026-12-31T18:00:00Z' })
  .transform((value) => new Date(value));

const categoryIds = z
  .array(z.number().int().positive(), { error: 'categoryIds must be an array of positive integers' })
  .max(20, 'A task can have at most 20 categories');

// ≈ 'title' => 'required|string|min:3|max:200', 'status' => 'nullable|in:todo,in_progress,done'
export const createTaskSchema = z.object({
  title,
  description: description.optional(),
  status: status.optional(),
  priority: priority.optional(),
  dueDate: dueDate.optional(),
  categoryIds: categoryIds.optional(),
});

// كل الحقول اختيارية (≈ 'sometimes')، و null بيمسح description و dueDate
export const updateTaskSchema = z
  .object({
    title: title.optional(),
    description: description.nullable().optional(),
    status: status.optional(),
    priority: priority.optional(),
    dueDate: dueDate.nullable().optional(),
    categoryIds: categoryIds.optional(),
  })
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    error: 'Provide at least one field to update',
  });

// الحقول اللي مسموح نرتّب فيها. "-" بالأول = تنازلي (نفس أسلوب JSON:API و spatie/laravel-query-builder)
export const TASK_SORTS = ['createdAt', 'dueDate', 'priority', 'title'] as const;
const sortValues = TASK_SORTS.flatMap((field) => [field, `-${field}`] as const);

// Query string دايماً نص، فـ coerce بيحوّل "5" لـ 5
// ≈ GET /api/tasks?q=report&status=todo&sort=-dueDate&page=2&perPage=10
export const taskFiltersSchema = paginationSchema.extend({
  q: z.string().trim().min(1, 'q cannot be empty').max(100, 'q must be at most 100 characters').optional(),
  status: status.optional(),
  priority: priority.optional(),
  categoryId: z.coerce
    .number({ error: 'categoryId must be a number' })
    .int()
    .positive('categoryId must be a positive integer')
    .optional(),
  // ⚠️ قائمة ثابتة، مش أي نص: ما منمرّر اسم عمود من المستخدم للـ query مباشرة
  sort: z.enum(sortValues, { error: `sort must be one of: ${sortValues.join(', ')}` }).default('-createdAt'),
});

export type CreateTaskInput = z.output<typeof createTaskSchema>;
export type UpdateTaskInput = z.output<typeof updateTaskSchema>;
export type TaskFilters = z.output<typeof taskFiltersSchema>;
