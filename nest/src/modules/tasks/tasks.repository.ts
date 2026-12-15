import { Injectable } from '@nestjs/common';
import { toSkipTake } from '../../common/http/pagination.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../prisma/prisma.service.ts';
import type { CreateTaskInput, TaskFilters, UpdateTaskInput } from './tasks.schemas.ts';

type Db = Prisma.TransactionClient;

const taskInclude = {
  categories: { select: { id: true, name: true, color: true } },
  user: { select: { id: true, name: true } },
  _count: { select: { attachments: true } },
} satisfies Prisma.TaskInclude;

function toOrderBy(sort: TaskFilters['sort']): Prisma.TaskOrderByWithRelationInput[] {
  const direction = sort.startsWith('-') ? 'desc' : 'asc';
  const field = sort.replace(/^-/, '') as 'createdAt' | 'dueDate' | 'priority' | 'title';
  const primary: Prisma.TaskOrderByWithRelationInput =
    field === 'dueDate' ? { dueDate: { sort: direction, nulls: 'last' } } : { [field]: direction };
  return [primary, { id: direction }];
}

function toWhere(filters: TaskFilters, ownerId: number | undefined): Prisma.TaskWhereInput {
  return {
    userId: ownerId,
    status: filters.status,
    priority: filters.priority,
    ...(filters.categoryId !== undefined && { categories: { some: { id: filters.categoryId } } }),
    ...(filters.q && {
      OR: [
        { title: { contains: filters.q, mode: 'insensitive' } },
        { description: { contains: filters.q, mode: 'insensitive' } },
      ],
    }),
  };
}

// نفس queries نسخة Express حرفياً. الفرق الوحيد: this.prisma بدل prisma المستورد
@Injectable()
export class TasksRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(filters: TaskFilters, ownerId: number | undefined) {
    const where = toWhere(filters, ownerId);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        include: taskInclude,
        orderBy: toOrderBy(filters.sort),
        ...toSkipTake(filters),
      }),
      this.prisma.task.count({ where }),
    ]);
    return { items, total };
  }

  findById(id: number, db: Db = this.prisma) {
    return db.task.findUnique({ where: { id }, include: taskInclude });
  }

  create(input: CreateTaskInput, userId: number, db: Db = this.prisma) {
    const { categoryIds, ...data } = input;
    return db.task.create({
      data: { ...data, userId, ...(categoryIds && { categories: { connect: categoryIds.map((id) => ({ id })) } }) },
      include: taskInclude,
    });
  }

  update(id: number, input: UpdateTaskInput & { reminderSentAt?: Date | null }, db: Db = this.prisma) {
    const { categoryIds, ...data } = input;
    return db.task.update({
      where: { id },
      data: { ...data, ...(categoryIds && { categories: { set: categoryIds.map((id) => ({ id })) } }) },
      include: taskInclude,
    });
  }

  delete(id: number) {
    return this.prisma.task.delete({ where: { id } });
  }
}
