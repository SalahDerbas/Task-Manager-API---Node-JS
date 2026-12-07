import { prisma } from '../../lib/prisma.ts';
import { AppError } from '../../shared/errors/app-error.ts';
import { buildMeta } from '../../shared/http/pagination.ts';
import { deleteFiles } from '../../shared/uploads/storage.ts';
import { attachmentRepository } from '../attachments/attachment.repository.ts';
import { categoryRepository } from '../categories/category.repository.ts';
import { taskRepository } from './task.repository.ts';
import type { Actor, CreateTaskInput, TaskFilters, UpdateTaskInput } from './task.types.ts';

// Service = منطق العمل (Business logic)، وما بيعرف شي عن HTTP (لا req ولا res)
// actor = مين عم يعمل الطلب. هيك الـ service بيقرر الصلاحيات (≈ TaskPolicy بـ Laravel)

type Db = Parameters<typeof taskRepository.findById>[1];

const isAdmin = (actor: Actor) => actor.role === 'admin';

// ≈ TaskPolicy::view(): الـ admin بيشوف كل شي، والمستخدم بيشوف مهامه بس
// ⚠️ منرجّع 404 مش 403 إذا المهمة لغيره: ما منخبّره إنه في مهمة بهالرقم أصلاً
async function findOwnedTask(id: number, actor: Actor, db: Db = prisma) {
  const task = await taskRepository.findById(id, db);
  if (!task || (!isAdmin(actor) && task.userId !== actor.id)) {
    throw AppError.notFound('Task not found');
  }
  return task;
}

// قاعدة عمل: ما منسمح نربط مهمة بتصنيف مش موجود، ومنرجّع أي IDs بالضبط هي الغلط
async function assertCategoriesExist(categoryIds: number[] | undefined, db: Db): Promise<void> {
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
  async list(filters: TaskFilters, actor: Actor) {
    const { items, total } = await taskRepository.findPage(filters, isAdmin(actor) ? undefined : actor.id);
    return { items, meta: buildMeta(filters, total) };
  },

  getById(id: number, actor: Actor) {
    return findOwnedTask(id, actor);
  },

  // ≈ DB::transaction(function () { ... })
  create(input: CreateTaskInput, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      await assertCategoriesExist(input.categoryIds, tx);
      return taskRepository.create(input, actor.id, tx);
    });
  },

  update(id: number, input: UpdateTaskInput, actor: Actor) {
    return prisma.$transaction(async (tx) => {
      await findOwnedTask(id, actor, tx);
      await assertCategoriesExist(input.categoryIds, tx);
      return taskRepository.update(id, input, tx);
    });
  },

  // الـ DB بتحذف سجلات المرفقات لحالها (onDelete: Cascade)، بس الملفات على القرص لأ
  // فمنجيب أسماءها قبل الحذف، ومنمسحها بعد ما ينجح
  async remove(id: number, actor: Actor): Promise<void> {
    await findOwnedTask(id, actor);
    const storedNames = await attachmentRepository.findStoredNamesByTask(id);
    await taskRepository.delete(id);
    await deleteFiles('attachments', storedNames);
  },
};
