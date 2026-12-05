import type { Request, Response } from 'express';
import { created, noContent, ok } from '../../shared/http/api-response.ts';
import { idParamSchema, parse } from '../../shared/validation/parse.ts';
import { createCategorySchema, updateCategorySchema } from './category.schemas.ts';
import { categoryService } from './category.service.ts';

export const categoryController = {
  async index(_req: Request, res: Response): Promise<void> {
    ok(res, await categoryService.list());
  },

  async show(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    ok(res, await categoryService.getById(id));
  },

  async store(req: Request, res: Response): Promise<void> {
    created(res, await categoryService.create(parse(createCategorySchema, req.body)));
  },

  async update(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    ok(res, await categoryService.update(id, parse(updateCategorySchema, req.body)));
  },

  async destroy(req: Request, res: Response): Promise<void> {
    const { id } = parse(idParamSchema, req.params, 400);
    await categoryService.remove(id);
    noContent(res);
  },
};
