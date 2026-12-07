import type { Request, Response } from 'express';
import { currentUser } from '../../middlewares/authenticate.ts';
import { noContent, ok } from '../../shared/http/api-response.ts';
import { IMAGE_TYPES, validateFile } from '../../shared/uploads/upload.ts';
import { userService } from './user.service.ts';

export const userController = {
  // ≈ return $request->user();
  async me(req: Request, res: Response): Promise<void> {
    ok(res, await userService.getById(currentUser(req).id));
  },

  // ≈ $request->file('avatar')->store('avatars', 'public')
  async updateAvatar(req: Request, res: Response): Promise<void> {
    const file = await validateFile(req, 'avatar', IMAGE_TYPES);
    ok(res, await userService.updateAvatar(currentUser(req).id, file));
  },

  async removeAvatar(req: Request, res: Response): Promise<void> {
    await userService.removeAvatar(currentUser(req).id);
    noContent(res);
  },

  async index(_req: Request, res: Response): Promise<void> {
    ok(res, await userService.list());
  },
};
