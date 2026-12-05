import type { z } from 'zod';
import type { createTaskSchema, taskFiltersSchema, updateTaskSchema } from './task.schemas.ts';

// الأنواع صارت محسوبة من الـ schemas: مصدر واحد للحقيقة
// بالمرحلة 3 كانت مكتوبة بالإيد، وكان ممكن تختلف عن الـ validation بدون ما ننتبه
export type CreateTaskInput = z.output<typeof createTaskSchema>;
export type UpdateTaskInput = z.output<typeof updateTaskSchema>;
export type TaskFilters = z.output<typeof taskFiltersSchema>;
