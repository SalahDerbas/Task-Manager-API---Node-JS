import type { Request, Response } from 'express';
import { created, noContent, ok } from '../../shared/http/api-response.ts';
import { idParamSchema, parse } from '../../shared/validation/parse.ts';
import { createTaskSchema, taskFiltersSchema, updateTaskSchema } from './task.schemas.ts';
import { taskService } from './task.service.ts';

// Controller = طبقة HTTP بس: بياخد من req، بيعمل validate، بيستدعي الـ service، وبيرد بـ res
// parse() ≈ $request->validate(): إذا فشل بيرمي خطأ 422 (أو 400) والـ controller ما بيكمّل
export const taskController = {
  async index(req: Request, res: Response): Promise<void> {
    const filters = parse(taskFiltersSchema, req.query, 400);
    ok(res, await taskService.list(filters));
  },

  async show(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    ok(res, await taskService.getById(id));
  },

  async store(req: Request, res: Response): Promise<void> {
    const input = parse(createTaskSchema, req.body);
    created(res, await taskService.create(input));
  },

  async update(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    const input = parse(updateTaskSchema, req.body);
    ok(res, await taskService.update(id, input));
  },

  async destroy(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    await taskService.remove(id);
    noContent(res);
  },
};
