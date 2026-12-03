import { HttpError, readJsonBody, sendJson, type Handler } from '../lib/http.ts';
import { TASK_STATUSES, taskStore, type CreateTaskInput, type TaskStatus } from './task.store.ts';

function parseId(raw: string | undefined): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, 'Invalid task id');
  }
  return id;
}

// Validation يدوي مؤقتاً، بالمرحلة 4 بيصير Zod schema (متل Form Request)
function validateCreateTask(body: unknown): CreateTaskInput {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(422, 'Body must be a JSON object');
  }

  const { title, status } = body as Record<string, unknown>;

  if (typeof title !== 'string' || title.trim().length < 3) {
    throw new HttpError(422, 'title is required and must be at least 3 characters');
  }

  if (status !== undefined && !TASK_STATUSES.includes(status as TaskStatus)) {
    throw new HttpError(422, `status must be one of: ${TASK_STATUSES.join(', ')}`);
  }

  return { title: title.trim(), status: status as TaskStatus | undefined };
}

export const listTasks: Handler = async (_req, res) => {
  const tasks = await taskStore.list();
  sendJson(res, 200, { success: true, data: tasks });
};

export const getTask: Handler = async (_req, res, params) => {
  const task = await taskStore.findById(parseId(params.id));
  if (!task) {
    throw new HttpError(404, 'Task not found');
  }
  sendJson(res, 200, { success: true, data: task });
};

export const createTask: Handler = async (req, res) => {
  const body = await readJsonBody(req);
  const input = validateCreateTask(body);
  const task = await taskStore.create(input);
  sendJson(res, 201, { success: true, data: task });
};

export const deleteTask: Handler = async (_req, res, params) => {
  const deleted = await taskStore.remove(parseId(params.id));
  if (!deleted) {
    throw new HttpError(404, 'Task not found');
  }
  res.writeHead(204).end();
};
