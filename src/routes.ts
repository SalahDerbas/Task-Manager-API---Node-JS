import { Router } from 'express';
import { categoryRoutes } from './modules/categories/category.routes.ts';
import { taskRoutes } from './modules/tasks/task.routes.ts';

// ≈ routes/api.php: كل module بيتسجّل هون تحت prefix
export const apiRoutes = Router();

apiRoutes.use('/tasks', taskRoutes);
apiRoutes.use('/categories', categoryRoutes);
// بالمرحلة 5: apiRoutes.use('/auth', authRoutes); apiRoutes.use('/users', userRoutes);
