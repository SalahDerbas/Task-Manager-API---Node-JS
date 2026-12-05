import { Router } from 'express';
import { authorize } from '../../middlewares/authorize.ts';
import { userController } from './user.controller.ts';

// كل الـ routes هون ورا authenticate (مسجّلة بـ src/routes.ts)
export const userRoutes = Router();

userRoutes.get('/me', userController.me);
userRoutes.get('/', authorize('admin'), userController.index); // ≈ ->middleware('can:viewAny,User')
