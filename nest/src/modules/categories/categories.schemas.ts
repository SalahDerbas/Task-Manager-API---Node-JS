import { z } from 'zod';

// نفس category.schemas.ts تبع نسخة Express
const name = z.string().trim().min(2, 'name must be at least 2 characters').max(50);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'color must be a hex color like #3b82f6');

export const createCategorySchema = z.object({
  name,
  color: color.optional(),
});

export const updateCategorySchema = z
  .object({
    name: name.optional(),
    color: color.nullable().optional(),
  })
  .refine((data) => data.name !== undefined || data.color !== undefined, {
    error: 'Provide at least one field: name, color',
  });

export type CreateCategoryInput = z.output<typeof createCategorySchema>;
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>;
