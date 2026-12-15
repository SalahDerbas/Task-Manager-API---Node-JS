import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../prisma/prisma.service.ts';
import type { CreateCategoryInput, UpdateCategoryInput } from './categories.schemas.ts';

type Db = Prisma.TransactionClient;

@Injectable()
export class CategoriesRepository {
  constructor(private readonly prisma: PrismaService) {}

  findMany() {
    return this.prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { tasks: true } } },
    });
  }

  findById(id: number) {
    return this.prisma.category.findUnique({ where: { id }, include: { _count: { select: { tasks: true } } } });
  }

  async findExistingIds(ids: number[], db: Db = this.prisma): Promise<number[]> {
    const rows = await db.category.findMany({ where: { id: { in: ids } }, select: { id: true } });
    return rows.map((row) => row.id);
  }

  create(input: CreateCategoryInput) {
    return this.prisma.category.create({ data: input });
  }

  // تصنيف مش موجود ← Prisma P2025 ← الـ filter بيرجّع 404
  update(id: number, input: UpdateCategoryInput) {
    return this.prisma.category.update({ where: { id }, data: input });
  }

  delete(id: number) {
    return this.prisma.category.delete({ where: { id } });
  }
}
