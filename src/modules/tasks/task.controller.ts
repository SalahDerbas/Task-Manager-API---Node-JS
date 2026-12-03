import type { Request, Response } from 'express';
import { created, noContent, ok } from '../../shared/http/api-response.ts';
import { taskService } from './task.service.ts';
import { parseCreateTask, parseId, parseTaskFilters, parseUpdateTask } from './task.validation.ts';

// Controller = طبقة HTTP بس: بياخد من req، بيستدعي الـ service، وبيرد بـ res
// ما في try/catch: بـ Express 5 أي خطأ (حتى بـ async) بيروح لحاله للـ error handler
export const taskController = {
  async index(req: Request, res: Response): Promise<void> {
    const filters = parseTaskFilters(req.query);
    ok(res, await taskService.list(filters));
  },

  async show(req: Request, res: Response): Promise<void> {
    ok(res, await taskService.getById(parseId(req.params.id)));
  },

  async store(req: Request, res: Response): Promise<void> {
    const input = parseCreateTask(req.body);
    created(res, await taskService.create(input));
  },

  async update(req: Request, res: Response): Promise<void> {
    const input = parseUpdateTask(req.body);
    ok(res, await taskService.update(parseId(req.params.id), input));
  },

  async destroy(req: Request, res: Response): Promise<void> {
    await taskService.remove(parseId(req.params.id));
    noContent(res);
  },
};
