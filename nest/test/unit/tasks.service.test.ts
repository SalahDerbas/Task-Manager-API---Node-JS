import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ValidationException } from '../../src/common/errors/validation.exception.ts';
import { CategoriesRepository } from '../../src/modules/categories/categories.repository.ts';
import { TasksRepository } from '../../src/modules/tasks/tasks.repository.ts';
import { TasksService } from '../../src/modules/tasks/tasks.service.ts';
import { PrismaService } from '../../src/prisma/prisma.service.ts';

// هون بتبيّن فايدة الـ Dependency Injection:
// منبني TasksService مع repositories وهمية، بدون قاعدة بيانات أبداً (≈ $this->mock(TaskRepository::class))
// بنسخة Express كنا نحتاج vi.mock('../../src/lib/prisma.ts') لنعمل نفس الشي
describe('TasksService (unit, no database)', () => {
  const tasks = { findById: vi.fn(), create: vi.fn() };
  const categories = { findExistingIds: vi.fn() };
  // $transaction بيشغّل الدالة مباشرة بدون DB حقيقية
  const prisma = { $transaction: vi.fn((work: (tx: unknown) => unknown) => work({})) };
  let service: TasksService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        TasksService,
        { provide: TasksRepository, useValue: tasks },
        { provide: CategoriesRepository, useValue: categories },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(TasksService);
  });

  it('hides another user’s task behind a 404', async () => {
    tasks.findById.mockResolvedValue({ id: 1, userId: 2 });

    await expect(service.getById(1, { id: 3, role: 'user' })).rejects.toBeInstanceOf(NotFoundException);
  });

  it('lets an admin see any task', async () => {
    tasks.findById.mockResolvedValue({ id: 1, userId: 2 });

    await expect(service.getById(1, { id: 3, role: 'admin' })).resolves.toEqual({ id: 1, userId: 2 });
  });

  it('lists exactly which categories are missing, without creating the task', async () => {
    categories.findExistingIds.mockResolvedValue([1]);

    const error = await service
      .create({ title: 'Plan', categoryIds: [1, 5, 5, 7] }, { id: 1, role: 'user' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ValidationException);
    expect((error as ValidationException).details).toEqual({ categoryIds: 'Categories not found: 5, 7' });
    expect(tasks.create).not.toHaveBeenCalled();
  });
});
