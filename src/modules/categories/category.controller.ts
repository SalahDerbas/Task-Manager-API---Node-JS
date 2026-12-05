import type { Request, Response } from 'express';
import { created, noContent, ok } from '../../shared/http/api-response.ts';
import { parseId } from '../../shared/validation/helpers.ts';
import { categoryService } from './category.service.ts';
import { parseCreateCategory, parseUpdateCategory } from './category.validation.ts';

export const categoryController = {
  async index(_req: Request, res: Response): Promise<void> {
    ok(res, await categoryService.list());
  },

  async show(req: Request, res: Response): Promise<void> {
    ok(res, await categoryService.getById(parseId(req.params.id, 'category id')));
  },

  async store(req: Request, res: Response): Promise<void> {
    created(res, await categoryService.create(parseCreateCategory(req.body)));
  },

  async update(req: Request, res: Response): Promise<void> {
    const input = parseUpdateCategory(req.body);
    ok(res, await categoryService.update(parseId(req.params.id, 'category id'), input));
  },

  async destroy(req: Request, res: Response): Promise<void> {
    await categoryService.remove(parseId(req.params.id, 'category id'));
    noContent(res);
  },
};
