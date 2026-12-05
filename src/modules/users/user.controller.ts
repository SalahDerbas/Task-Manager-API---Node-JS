import type { Request, Response } from 'express';
import { currentUser } from '../../middlewares/authenticate.ts';
import { ok } from '../../shared/http/api-response.ts';
import { userService } from './user.service.ts';

export const userController = {
  // ≈ return $request->user();
  async me(req: Request, res: Response): Promise<void> {
    ok(res, await userService.getById(currentUser(req).id));
  },

  async index(_req: Request, res: Response): Promise<void> {
    ok(res, await userService.list());
  },
};
