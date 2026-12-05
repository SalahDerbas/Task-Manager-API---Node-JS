import { Router } from 'express';
import { authorize } from '../../middlewares/authorize.ts';
import { categoryController } from './category.controller.ts';

// ≈ Route::apiResource('categories', CategoryController::class)
// القراءة لأي مستخدم مسجّل، والإنشاء والتعديل والحذف للـ admin بس
export const categoryRoutes = Router();

categoryRoutes.get('/', categoryController.index);
categoryRoutes.get('/:id', categoryController.show);
categoryRoutes.post('/', authorize('admin'), categoryController.store);
categoryRoutes.patch('/:id', authorize('admin'), categoryController.update);
categoryRoutes.delete('/:id', authorize('admin'), categoryController.destroy);
