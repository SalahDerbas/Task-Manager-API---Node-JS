import { Injectable, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../../common/decorators/current-user.decorator.ts';
import { ValidationException } from '../../common/errors/validation.exception.ts';
import { Paginated } from '../../common/http/pagination.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../prisma/prisma.service.ts';
import { CategoriesRepository } from '../categories/categories.repository.ts';
import { TasksRepository } from './tasks.repository.ts';
import type { CreateTaskInput, TaskFilters, UpdateTaskInput } from './tasks.schemas.ts';

type Db = Prisma.TransactionClient;
const isAdmin = (actor: AuthUser) => actor.role === 'admin';

// نفس منطق task.service.ts بنسخة Express. شو ما نقلناه هون:
//   - forget(cacheKeys.categoriesList): نسخة Nest ما فيها Redis cache
//   - مسح ملفات المرفقات من القرص: نسخة Nest ما فيها uploads
@Injectable()
export class TasksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasks: TasksRepository,
    private readonly categories: CategoriesRepository,
  ) {}

  async list(filters: TaskFilters, actor: AuthUser) {
    const { items, total } = await this.tasks.findPage(filters, isAdmin(actor) ? undefined : actor.id);
    // Paginated ≈ LengthAwarePaginator: الـ ResponseInterceptor بيحوّله لـ { data, meta }
    return Paginated.of(items, filters, total);
  }

  getById(id: number, actor: AuthUser) {
    return this.findOwnedTask(id, actor);
  }

  create(input: CreateTaskInput, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      await this.assertCategoriesExist(input.categoryIds, tx);
      return this.tasks.create(input, actor.id, tx);
    });
  }

  update(id: number, input: UpdateTaskInput, actor: AuthUser) {
    return this.prisma.$transaction(async (tx) => {
      const existing = await this.findOwnedTask(id, actor, tx);
      await this.assertCategoriesExist(input.categoryIds, tx);
      const dueDateChanged = input.dueDate !== undefined && input.dueDate?.getTime() !== existing.dueDate?.getTime();
      return this.tasks.update(id, { ...input, ...(dueDateChanged && { reminderSentAt: null }) }, tx);
    });
  }

  async remove(id: number, actor: AuthUser): Promise<void> {
    await this.findOwnedTask(id, actor);
    await this.tasks.delete(id);
  }

  // ≈ TaskPolicy::view(). منرجّع 404 مش 403 إذا المهمة لغيره
  private async findOwnedTask(id: number, actor: AuthUser, db?: Db) {
    const task = await this.tasks.findById(id, db);
    if (!task || (!isAdmin(actor) && task.userId !== actor.id)) {
      throw new NotFoundException('Task not found');
    }
    return task;
  }

  private async assertCategoriesExist(categoryIds: number[] | undefined, db: Db): Promise<void> {
    if (!categoryIds || categoryIds.length === 0) return;
    const unique = [...new Set(categoryIds)];
    const existing = await this.categories.findExistingIds(unique, db);
    const missing = unique.filter((id) => !existing.includes(id));
    if (missing.length > 0) {
      throw new ValidationException({ categoryIds: `Categories not found: ${missing.join(', ')}` });
    }
  }
}
