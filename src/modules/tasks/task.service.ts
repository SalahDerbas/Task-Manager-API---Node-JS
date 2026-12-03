import { AppError } from '../../shared/errors/app-error.ts';
import { taskRepository } from './task.repository.ts';
import type { CreateTaskInput, Task, TaskFilters, UpdateTaskInput } from './task.types.ts';

// Service = منطق العمل (Business logic)، وما بيعرف شي عن HTTP (لا req ولا res)
// ≈ Service class / Action بـ Laravel
export const taskService = {
  list(filters: TaskFilters): Promise<Task[]> {
    return taskRepository.findMany(filters);
  },

  async getById(id: number): Promise<Task> {
    const task = await taskRepository.findById(id);
    if (!task) throw AppError.notFound('Task not found'); // ≈ findOrFail()
    return task;
  },

  create(input: CreateTaskInput): Promise<Task> {
    return taskRepository.create(input);
  },

  async update(id: number, input: UpdateTaskInput): Promise<Task> {
    const task = await taskRepository.update(id, input);
    if (!task) throw AppError.notFound('Task not found');
    return task;
  },

  async remove(id: number): Promise<void> {
    const deleted = await taskRepository.delete(id);
    if (!deleted) throw AppError.notFound('Task not found');
  },
};
