import { Router } from 'express';
import { taskRoutes } from './modules/tasks/task.routes.ts';

// ≈ routes/api.php: كل module بيتسجّل هون تحت prefix
export const apiRoutes = Router();

apiRoutes.use('/tasks', taskRoutes);
// بالمراحل الجاية: apiRoutes.use('/auth', authRoutes); apiRoutes.use('/categories', ...);
