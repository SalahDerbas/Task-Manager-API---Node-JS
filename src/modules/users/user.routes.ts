import { Router } from 'express';
import { authorize } from '../../middlewares/authorize.ts';
import { singleFile } from '../../shared/uploads/upload.ts';
import { userController } from './user.controller.ts';

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

// كل الـ routes هون ورا authenticate (مسجّلة بـ src/routes.ts)
export const userRoutes = Router();

userRoutes.get('/me', userController.me);
// PUT لأنه منستبدل الصورة كلها، مش منضيف وحدة جديدة
userRoutes.put('/me/avatar', singleFile('avatar', MAX_AVATAR_BYTES), userController.updateAvatar);
userRoutes.delete('/me/avatar', userController.removeAvatar);
userRoutes.get('/', authorize('admin'), userController.index); // ≈ ->middleware('can:viewAny,User')
