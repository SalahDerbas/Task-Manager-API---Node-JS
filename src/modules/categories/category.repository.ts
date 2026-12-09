import type { Prisma } from '../../generated/prisma/client.ts';
import { prisma } from '../../lib/prisma.ts';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.types.ts';

type Db = Prisma.TransactionClient;

export const categoryRepository = {
  // ≈ Category::withCount('tasks')->orderBy('name')->get()
  findMany(db: Db = prisma) {
    return db.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { tasks: true } } },
    });
  },

  findById(id: number, db: Db = prisma) {
    return db.category.findUnique({
      where: { id },
      include: { _count: { select: { tasks: true } } },
    });
  },

  // ≈ Category::whereIn('id', $ids)->pluck('id')
  async findExistingIds(ids: number[], db: Db = prisma): Promise<number[]> {
    const rows = await db.category.findMany({ where: { id: { in: ids } }, select: { id: true } });
    return rows.map((row) => row.id);
  },

  create(input: CreateCategoryInput, db: Db = prisma) {
    return db.category.create({ data: input });
  },

  update(id: number, input: UpdateCategoryInput, db: Db = prisma) {
    return db.category.update({ where: { id }, data: input });
  },

  delete(id: number, db: Db = prisma) {
    // جدول الربط مع المهام بينمسح لحاله، والمهام نفسها بتضل
    return db.category.delete({ where: { id } });
  },
};
