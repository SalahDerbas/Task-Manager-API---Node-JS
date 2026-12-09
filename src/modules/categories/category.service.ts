import { cacheKeys, forget, remember } from '../../shared/cache/cache.ts';
import { AppError } from '../../shared/errors/app-error.ts';
import { categoryRepository } from './category.repository.ts';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.types.ts';

export const categoryService = {
  // ≈ Cache::remember('categories', 300, fn () => Category::withCount('tasks')->get())
  // التصنيفات بتنقرأ كتير وبتتغير قليل: مثال مثالي للـ cache
  list() {
    return remember(cacheKeys.categoriesList, () => categoryRepository.findMany());
  },

  async getById(id: number) {
    const category = await categoryRepository.findById(id);
    if (!category) throw AppError.notFound('Category not found');
    return category;
  },

  // اسم مكرر ← Prisma بيرمي P2002 ← الـ error handler بيرجّع 409 Conflict
  async create(input: CreateCategoryInput) {
    const category = await categoryRepository.create(input);
    await forget(cacheKeys.categoriesList);
    return category;
  },

  // تصنيف مش موجود ← P2025 ← 404
  async update(id: number, input: UpdateCategoryInput) {
    const category = await categoryRepository.update(id, input);
    await forget(cacheKeys.categoriesList);
    return category;
  },

  async remove(id: number): Promise<void> {
    await categoryRepository.delete(id);
    await forget(cacheKeys.categoriesList);
  },
};
