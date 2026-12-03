export type TaskStatus = 'todo' | 'in_progress' | 'done';

export const TASK_STATUSES: readonly TaskStatus[] = ['todo', 'in_progress', 'done'];

export interface Task {
  id: number;
  title: string;
  status: TaskStatus;
  createdAt: string;
}

export interface CreateTaskInput {
  title: string;
  status?: TaskStatus | undefined;
}

// ⚠️ هاد الـ Map عايش طول عمر الـ Process، ومشترك بين كل الـ Requests وكل المستخدمين.
// بـ PHP-FPM كل request بيبلش من الصفر، هون لأ. (بالمرحلة 3 بنستبدله بـ Prisma)
const tasks = new Map<number, Task>();
let nextId = 1;

// الدوال async عن قصد: لما نحط Prisma مكانها، الكود اللي بيستدعيها ما رح يتغير
export const taskStore = {
  async list(): Promise<Task[]> {
    return [...tasks.values()];
  },

  async findById(id: number): Promise<Task | undefined> {
    return tasks.get(id);
  },

  async create(input: CreateTaskInput): Promise<Task> {
    const task: Task = {
      id: nextId++,
      title: input.title,
      status: input.status ?? 'todo',
      createdAt: new Date().toISOString(),
    };
    tasks.set(task.id, task);
    return task;
  },

  async remove(id: number): Promise<boolean> {
    return tasks.delete(id);
  },
};
