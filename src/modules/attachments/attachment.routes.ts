import { Router } from 'express';
import { singleFile } from '../../shared/uploads/upload.ts';
import { attachmentController } from './attachment.controller.ts';

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

// mergeParams: مشان نقدر نقرأ :taskId اللي جاي من الـ router الأب (tasks)
// ≈ Route::apiResource('tasks.attachments', ...) (nested resource)
export const attachmentRoutes = Router({ mergeParams: true });

attachmentRoutes.get('/', attachmentController.index);
attachmentRoutes.post('/', singleFile('file', MAX_ATTACHMENT_BYTES), attachmentController.store);
attachmentRoutes.get('/:attachmentId/download', attachmentController.download);
attachmentRoutes.delete('/:attachmentId', attachmentController.destroy);
