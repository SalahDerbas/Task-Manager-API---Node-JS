import type { Request, Response } from 'express';
import { z } from 'zod';
import { currentUser } from '../../middlewares/authenticate.ts';
import { created, noContent, ok } from '../../shared/http/api-response.ts';
import { DOCUMENT_TYPES, validateFile } from '../../shared/uploads/upload.ts';
import { parse } from '../../shared/validation/parse.ts';
import { attachmentService } from './attachment.service.ts';

const positiveId = (name: string) =>
  z.coerce
    .number({ error: `${name} must be a number` })
    .int()
    .positive(`${name} must be a positive integer`);

// الـ routes متداخلة: /api/tasks/:taskId/attachments/:attachmentId
const taskParams = z.object({ taskId: positiveId('taskId') });
const attachmentParams = taskParams.extend({ attachmentId: positiveId('attachmentId') });

export const attachmentController = {
  async index(req: Request, res: Response): Promise<void> {
    const { taskId } = parse(taskParams, req.params, 400);
    ok(res, await attachmentService.list(taskId, currentUser(req)));
  },

  // multer اشتغل قبل هالدالة وحطّ الملف بـ req.file
  async store(req: Request, res: Response): Promise<void> {
    const { taskId } = parse(taskParams, req.params, 400);
    const file = await validateFile(req, 'file', DOCUMENT_TYPES);
    created(res, await attachmentService.upload(taskId, file, currentUser(req)));
  },

  // ≈ return Storage::download($path, $originalName)
  async download(req: Request, res: Response): Promise<void> {
    const { taskId, attachmentId } = parse(attachmentParams, req.params, 400);
    const file = await attachmentService.getForDownload(taskId, attachmentId, currentUser(req));
    // res.download بيحط Content-Disposition: attachment، فالمتصفح بينزّل الملف وما بيفتحه
    res.type(file.mimeType);
    await new Promise<void>((resolve, reject) => {
      res.download(file.path, file.originalName, (error) => (error ? reject(error) : resolve()));
    });
  },

  async destroy(req: Request, res: Response): Promise<void> {
    const { taskId, attachmentId } = parse(attachmentParams, req.params, 400);
    await attachmentService.remove(taskId, attachmentId, currentUser(req));
    noContent(res);
  },
};
