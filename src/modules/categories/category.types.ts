import type { z } from 'zod';
import type { createCategorySchema, updateCategorySchema } from './category.schemas.ts';

export type CreateCategoryInput = z.output<typeof createCategorySchema>;
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>;
