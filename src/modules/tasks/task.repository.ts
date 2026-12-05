import { prisma } from '../../lib/prisma.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { CreateTaskInput, TaskFilters, UpdateTaskInput } from './task.types.ts';

// Repository = الطبقة الوحيدة اللي بتحكي مع قاعدة البيانات (≈ Eloquent queries)

// ≈ ->with(['categories:id,name,color', 'user:id,name'])
const taskInclude = {
  categories: { select: { id: true, name: true, color: true } },
  user: { select: { id: true, name: true } },
} satisfies Prisma.TaskInclude;

// كل الدوال بتقبل client اختياري: الـ prisma العادي، أو tx جوّا transaction
type Db = Prisma.TransactionClient;

export const taskRepository = {
  // ownerId = undefined يعني كل المهام (للـ admin)، ورقم يعني مهام مستخدم واحد
  // ≈ Task::query()->when($ownerId, fn ($q) => $q->where('user_id', $ownerId))
  findMany(filters: TaskFilters, ownerId: number | undefined, db: Db = prisma) {
    return db.task.findMany({
      where: {
        userId: ownerId,
        status: filters.status,
        priority: filters.priority,
        ...(filters.categoryId !== undefined && {
          categories: { some: { id: filters.categoryId } },
        }),
      },
      include: taskInclude,
      orderBy: { createdAt: 'desc' },
    });
  },

  findById(id: number, db: Db = prisma) {
    return db.task.findUnique({ where: { id }, include: taskInclude });
  },

  // ≈ $request->user()->tasks()->create($data)
  create(input: CreateTaskInput, userId: number, db: Db = prisma) {
    const { categoryIds, ...data } = input;
    return db.task.create({
      data: {
        ...data,
        userId,
        ...(categoryIds && { categories: { connect: categoryIds.map((id) => ({ id })) } }),
      },
      include: taskInclude,
    });
  },

  update(id: number, input: UpdateTaskInput, db: Db = prisma) {
    const { categoryIds, ...data } = input;
    // set ≈ ->categories()->sync($categoryIds)
    return db.task.update({
      where: { id },
      data: {
        ...data,
        ...(categoryIds && { categories: { set: categoryIds.map((id) => ({ id })) } }),
      },
      include: taskInclude,
    });
  },

  delete(id: number, db: Db = prisma) {
    return db.task.delete({ where: { id } });
  },
};
