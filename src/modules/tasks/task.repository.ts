import type { CreateTaskInput, Task, TaskFilters, UpdateTaskInput } from './task.types.ts';

// Repository = الطبقة الوحيدة اللي بتعرف وين البيانات محفوظة (≈ Eloquent queries)
// هلق Map بالـ memory، وبالمرحلة 3 بنبدّل جوّا هالملف بس لـ Prisma
const tasks = new Map<number, Task>();
let nextId = 1;

export const taskRepository = {
  async findMany(filters: TaskFilters): Promise<Task[]> {
    const all = [...tasks.values()];
    return filters.status ? all.filter((t) => t.status === filters.status) : all;
  },

  async findById(id: number): Promise<Task | undefined> {
    return tasks.get(id);
  },

  async create(input: CreateTaskInput): Promise<Task> {
    const now = new Date().toISOString();
    const task: Task = {
      id: nextId++,
      title: input.title,
      status: input.status ?? 'todo',
      createdAt: now,
      updatedAt: now,
    };
    tasks.set(task.id, task);
    return task;
  },

  async update(id: number, input: UpdateTaskInput): Promise<Task | undefined> {
    const existing = tasks.get(id);
    if (!existing) return undefined;

    const updated: Task = {
      ...existing,
      ...(input.title !== undefined && { title: input.title }),
      ...(input.status !== undefined && { status: input.status }),
      updatedAt: new Date().toISOString(),
    };
    tasks.set(id, updated);
    return updated;
  },

  async delete(id: number): Promise<boolean> {
    return tasks.delete(id);
  },
};
