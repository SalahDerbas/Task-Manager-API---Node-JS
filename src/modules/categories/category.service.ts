import { AppError } from '../../shared/errors/app-error.ts';
import { categoryRepository } from './category.repository.ts';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.types.ts';

export const categoryService = {
  list() {
    return categoryRepository.findMany();
  },

  async getById(id: number) {
    const category = await categoryRepository.findById(id);
    if (!category) throw AppError.notFound('Category not found');
    return category;
  },

  // اسم مكرر ← Prisma بيرمي P2002 ← الـ error handler بيرجّع 409 Conflict
  create(input: CreateCategoryInput) {
    return categoryRepository.create(input);
  },

  // تصنيف مش موجود ← P2025 ← 404
  update(id: number, input: UpdateCategoryInput) {
    return categoryRepository.update(id, input);
  },

  async remove(id: number): Promise<void> {
    await categoryRepository.delete(id);
  },
};
