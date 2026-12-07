import { Router } from 'express';
import { attachmentRoutes } from '../attachments/attachment.routes.ts';
import { taskController } from './task.controller.ts';

// ≈ Route::apiResource('tasks', TaskController::class)
export const taskRoutes = Router();

taskRoutes.get('/', taskController.index);
taskRoutes.post('/', taskController.store);
taskRoutes.get('/:id', taskController.show);
taskRoutes.patch('/:id', taskController.update);
taskRoutes.delete('/:id', taskController.destroy);

// /api/tasks/:taskId/attachments
taskRoutes.use('/:taskId/attachments', attachmentRoutes);
