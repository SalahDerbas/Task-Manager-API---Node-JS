import { prisma } from '../../lib/prisma.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { toSkipTake } from '../../shared/http/pagination.ts';
import type { CreateTaskInput, TaskFilters, UpdateTaskInput } from './task.types.ts';

// Repository = الطبقة الوحيدة اللي بتحكي مع قاعدة البيانات (≈ Eloquent queries)

// ≈ ->with(['categories:id,name,color', 'user:id,name'])
const taskInclude = {
  categories: { select: { id: true, name: true, color: true } },
  user: { select: { id: true, name: true } },
  _count: { select: { attachments: true } }, // ≈ ->withCount('attachments')
} satisfies Prisma.TaskInclude;

// "-dueDate" ← { dueDate: 'desc' }
// المهام بدون dueDate بتطلع آخر شي دايماً (nulls: 'last')
// priority بيترتّب حسب ترتيب الـ enum بالـ schema (low ثم medium ثم high)، مش أبجدياً
function toOrderBy(sort: TaskFilters['sort']): Prisma.TaskOrderByWithRelationInput[] {
  const direction = sort.startsWith('-') ? 'desc' : 'asc';
  const field = sort.replace(/^-/, '') as 'createdAt' | 'dueDate' | 'priority' | 'title';
  const primary: Prisma.TaskOrderByWithRelationInput =
    field === 'dueDate' ? { dueDate: { sort: direction, nulls: 'last' } } : { [field]: direction };
  // id كـ tie-breaker: مشان الترتيب يكون ثابت بين الصفحات لما قيمتين متساويين
  return [primary, { id: direction }];
}

function toWhere(filters: TaskFilters, ownerId: number | undefined): Prisma.TaskWhereInput {
  return {
    userId: ownerId,
    status: filters.status,
    priority: filters.priority,
    ...(filters.categoryId !== undefined && {
      categories: { some: { id: filters.categoryId } },
    }),
    // ≈ ->where(fn ($q) => $q->where('title', 'ilike', "%$q%")->orWhere('description', 'ilike', "%$q%"))
    // Prisma بيهرّب الـ % و _ لحاله، فما في SQL injection
    ...(filters.q && {
      OR: [
        { title: { contains: filters.q, mode: 'insensitive' } },
        { description: { contains: filters.q, mode: 'insensitive' } },
      ],
    }),
  };
}

// كل الدوال بتقبل client اختياري: الـ prisma العادي، أو tx جوّا transaction
type Db = Prisma.TransactionClient;

export const taskRepository = {
  // ownerId = undefined يعني كل المهام (للـ admin)، ورقم يعني مهام مستخدم واحد
  // ≈ Task::query()->when(...)->orderBy(...)->paginate($perPage)
  // Laravel بيعمل استعلامين: واحد للبيانات وواحد لـ COUNT. نحنا كمان، بس بـ transaction وحدة
  async findPage(filters: TaskFilters, ownerId: number | undefined) {
    const where = toWhere(filters, ownerId);
    const [items, total] = await prisma.$transaction([
      prisma.task.findMany({ where, include: taskInclude, orderBy: toOrderBy(filters.sort), ...toSkipTake(filters) }),
      prisma.task.count({ where }),
    ]);
    return { items, total };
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

  update(id: number, input: UpdateTaskInput & { reminderSentAt?: Date | null }, db: Db = prisma) {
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
