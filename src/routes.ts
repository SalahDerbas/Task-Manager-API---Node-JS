import { Router } from 'express';
import { authenticate } from './middlewares/authenticate.ts';
import { adminRoutes } from './modules/admin/admin.routes.ts';
import { authRoutes } from './modules/auth/auth.routes.ts';
import { categoryRoutes } from './modules/categories/category.routes.ts';
import { taskRoutes } from './modules/tasks/task.routes.ts';
import { userRoutes } from './modules/users/user.routes.ts';

// ≈ routes/api.php
export const apiRoutes = Router();

// عامة: ما بتحتاج توكن
apiRoutes.use('/auth', authRoutes);

// محمية: ≈ Route::middleware('auth:sanctum')->group(...)
apiRoutes.use('/users', authenticate, userRoutes);
apiRoutes.use('/tasks', authenticate, taskRoutes);
apiRoutes.use('/categories', authenticate, categoryRoutes);
apiRoutes.use('/admin', authenticate, adminRoutes);
