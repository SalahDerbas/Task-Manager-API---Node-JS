import { Router } from 'express';
import { taskController } from './task.controller.ts';

// ≈ Route::apiResource('tasks', TaskController::class)
export const taskRoutes = Router();

taskRoutes.get('/', taskController.index);
taskRoutes.post('/', taskController.store);
taskRoutes.get('/:id', taskController.show);
taskRoutes.patch('/:id', taskController.update);
taskRoutes.delete('/:id', taskController.destroy);
