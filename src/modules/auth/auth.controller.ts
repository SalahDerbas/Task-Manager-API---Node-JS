import type { Request, Response } from 'express';
import { created, noContent, ok } from '../../shared/http/api-response.ts';
import { parse } from '../../shared/validation/parse.ts';
import { loginSchema, refreshSchema, registerSchema } from './auth.schemas.ts';
import { authService } from './auth.service.ts';

export const authController = {
  async register(req: Request, res: Response): Promise<void> {
    created(res, await authService.register(parse(registerSchema, req.body)));
  },

  async login(req: Request, res: Response): Promise<void> {
    ok(res, await authService.login(parse(loginSchema, req.body)));
  },

  async refresh(req: Request, res: Response): Promise<void> {
    const { refreshToken } = parse(refreshSchema, req.body);
    ok(res, await authService.refresh(refreshToken));
  },

  async logout(req: Request, res: Response): Promise<void> {
    const { refreshToken } = parse(refreshSchema, req.body);
    await authService.logout(refreshToken);
    noContent(res);
  },
};
