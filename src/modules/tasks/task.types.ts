import type { z } from 'zod';
import type { Role } from '../../generated/prisma/client.ts';
import type { createTaskSchema, taskFiltersSchema, updateTaskSchema } from './task.schemas.ts';

// الأنواع محسوبة من الـ schemas: مصدر واحد للحقيقة
export type CreateTaskInput = z.output<typeof createTaskSchema>;
export type UpdateTaskInput = z.output<typeof updateTaskSchema>;
export type TaskFilters = z.output<typeof taskFiltersSchema>;

// مين عم يعمل الطلب (جاي من req.user)
export interface Actor {
  id: number;
  role: Role;
}
