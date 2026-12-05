import { Router } from 'express';
import { categoryController } from './category.controller.ts';

// ≈ Route::apiResource('categories', CategoryController::class)
// بالمرحلة 5: الإنشاء والتعديل والحذف بيصيروا لـ admin بس
export const categoryRoutes = Router();

categoryRoutes.get('/', categoryController.index);
categoryRoutes.post('/', categoryController.store);
categoryRoutes.get('/:id', categoryController.show);
categoryRoutes.patch('/:id', categoryController.update);
categoryRoutes.delete('/:id', categoryController.destroy);
