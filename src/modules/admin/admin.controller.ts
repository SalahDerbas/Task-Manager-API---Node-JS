import type { Request, Response } from 'express';
import { ok } from '../../shared/http/api-response.ts';
import { adminService } from './admin.service.ts';

export const adminController = {
  async queues(_req: Request, res: Response): Promise<void> {
    ok(res, await adminService.queueStats());
  },

  // 202 Accepted = "استلمنا الطلب ورح ينفّذ بالخلفية"، مش "خلص"
  async runReminders(_req: Request, res: Response): Promise<void> {
    res.status(202).json({ success: true, data: await adminService.runReminders() });
  },
};
