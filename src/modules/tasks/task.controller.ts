import type { Request, Response } from 'express';
import { currentUser } from '../../middlewares/authenticate.ts';
import { created, noContent, ok, paginated } from '../../shared/http/api-response.ts';
import { idParamSchema, parse } from '../../shared/validation/parse.ts';
import { createTaskSchema, taskFiltersSchema, updateTaskSchema } from './task.schemas.ts';
import { taskService } from './task.service.ts';

// Controller = طبقة HTTP بس: بياخد من req، بيعمل validate، بيستدعي الـ service، وبيرد بـ res
// currentUser(req) ≈ $request->user(): منمرّره للـ service مشان يقرر الصلاحيات
export const taskController = {
  async index(req: Request, res: Response): Promise<void> {
    const filters = parse(taskFiltersSchema, req.query, 400);
    const { items, meta } = await taskService.list(filters, currentUser(req));
    paginated(res, items, meta);
  },

  async show(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    ok(res, await taskService.getById(id, currentUser(req)));
  },

  async store(req: Request, res: Response): Promise<void> {
    const input = parse(createTaskSchema, req.body);
    created(res, await taskService.create(input, currentUser(req)));
  },

  async update(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    const input = parse(updateTaskSchema, req.body);
    ok(res, await taskService.update(id, input, currentUser(req)));
  },

  async destroy(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    await taskService.remove(id, currentUser(req));
    noContent(res);
  },
};
