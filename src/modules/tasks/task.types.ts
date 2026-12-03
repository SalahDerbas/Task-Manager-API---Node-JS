export type TaskStatus = 'todo' | 'in_progress' | 'done';

export const TASK_STATUSES: readonly TaskStatus[] = ['todo', 'in_progress', 'done'];

export interface Task {
  id: number;
  title: string;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  title: string;
  status?: TaskStatus | undefined;
}

export interface UpdateTaskInput {
  title?: string | undefined;
  status?: TaskStatus | undefined;
}

export interface TaskFilters {
  status?: TaskStatus | undefined;
}
