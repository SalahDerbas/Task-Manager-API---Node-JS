import { prisma } from '../../lib/prisma.ts';
import { AppError } from '../../shared/errors/app-error.ts';
import { categoryRepository } from '../categories/category.repository.ts';
import { taskRepository } from './task.repository.ts';
import type { CreateTaskInput, TaskFilters, UpdateTaskInput } from './task.types.ts';

// Service = منطق العمل (Business logic)، وما بيعرف شي عن HTTP (لا req ولا res)

// قاعدة عمل: ما منسمح نربط مهمة بتصنيف مش موجود، ومنرجّع أي IDs بالضبط هي الغلط
async function assertCategoriesExist(
  categoryIds: number[] | undefined,
  db: Parameters<typeof categoryRepository.findExistingIds>[1],
): Promise<void> {
  if (!categoryIds || categoryIds.length === 0) return;

  const unique = [...new Set(categoryIds)];
  const existing = await categoryRepository.findExistingIds(unique, db);
  const missing = unique.filter((id) => !existing.includes(id));

  if (missing.length > 0) {
    throw AppError.unprocessable('Validation failed', {
      categoryIds: `Categories not found: ${missing.join(', ')}`,
    });
  }
}

export const taskService = {
  list(filters: TaskFilters) {
    return taskRepository.findMany(filters);
  },

  async getById(id: number) {
    const task = await taskRepository.findById(id);
    if (!task) throw AppError.notFound('Task not found'); // ≈ findOrFail()
    return task;
  },

  // ≈ DB::transaction(function () { ... })
  // التحقق من التصنيفات والإنشاء لازم يصيروا سوا: إذا انحذف تصنيف بالنص، كل شي بيرجع
  create(input: CreateTaskInput) {
    return prisma.$transaction(async (tx) => {
      await assertCategoriesExist(input.categoryIds, tx);
      return taskRepository.create(input, tx);
    });
  },

  update(id: number, input: UpdateTaskInput) {
    return prisma.$transaction(async (tx) => {
      const existing = await taskRepository.findById(id, tx);
      if (!existing) throw AppError.notFound('Task not found');

      await assertCategoriesExist(input.categoryIds, tx);
      return taskRepository.update(id, input, tx);
    });
  },

  async remove(id: number): Promise<void> {
    // إذا المهمة مش موجودة، Prisma بيرمي P2025 والـ error handler بيحوّله لـ 404
    await taskRepository.delete(id);
  },
};
