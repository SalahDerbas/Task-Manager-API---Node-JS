import { TaskPriority, TaskStatus } from '../../generated/prisma/client.ts';

// الأنواع الأساسية جاية من Prisma مباشرة (مولّدة من schema.prisma)
// ≈ الـ Model class بـ Laravel: تعريف واحد بيمشي على كل المشروع
export { TaskPriority, TaskStatus };

export const TASK_STATUSES = Object.values(TaskStatus);
export const TASK_PRIORITIES = Object.values(TaskPriority);

export interface CreateTaskInput {
  title: string;
  description?: string | undefined;
  status?: TaskStatus | undefined;
  priority?: TaskPriority | undefined;
  dueDate?: Date | undefined;
  categoryIds?: number[] | undefined;
}

// null بـ description و dueDate معناها "امسح القيمة"، و undefined معناها "لا تلمسها"
export interface UpdateTaskInput {
  title?: string | undefined;
  description?: string | null | undefined;
  status?: TaskStatus | undefined;
  priority?: TaskPriority | undefined;
  dueDate?: Date | null | undefined;
  categoryIds?: number[] | undefined;
}

export interface TaskFilters {
  status?: TaskStatus | undefined;
  priority?: TaskPriority | undefined;
  categoryId?: number | undefined;
}
