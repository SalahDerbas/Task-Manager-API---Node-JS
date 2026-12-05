import { prisma } from '../../lib/prisma.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { CreateTaskInput, TaskFilters, UpdateTaskInput } from './task.types.ts';

// Repository = الطبقة الوحيدة اللي بتحكي مع قاعدة البيانات (≈ Eloquent queries)
// بالمرحلة 2 كان هون Map، وهلق Prisma. الـ service والـ controller ما تغيّروا تقريباً

// ≈ ->with('categories:id,name,color') بـ Eloquent (Eager loading)
const taskInclude = {
  categories: { select: { id: true, name: true, color: true } },
} satisfies Prisma.TaskInclude;

// كل الدوال بتقبل client اختياري: الـ prisma العادي، أو tx جوّا transaction
type Db = Prisma.TransactionClient;

export const taskRepository = {
  findMany(filters: TaskFilters, db: Db = prisma) {
    // ≈ Task::query()->when($status, fn ($q) => $q->where('status', $status))->latest()->get()
    return db.task.findMany({
      where: {
        status: filters.status,
        priority: filters.priority,
        // ≈ whereHas('categories', fn ($q) => $q->where('id', $categoryId))
        ...(filters.categoryId !== undefined && {
          categories: { some: { id: filters.categoryId } },
        }),
      },
      include: taskInclude,
      orderBy: { createdAt: 'desc' },
    });
  },

  findById(id: number, db: Db = prisma) {
    // ≈ Task::with('categories')->find($id)
    return db.task.findUnique({ where: { id }, include: taskInclude });
  },

  create(input: CreateTaskInput, db: Db = prisma) {
    const { categoryIds, ...data } = input;
    // ≈ $task = Task::create($data); $task->categories()->attach($categoryIds);
    return db.task.create({
      data: {
        ...data,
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
    // ≈ Task::findOrFail($id)->delete(). جدول الربط بينمسح لحاله (onDelete: Cascade)
    return db.task.delete({ where: { id } });
  },
};
