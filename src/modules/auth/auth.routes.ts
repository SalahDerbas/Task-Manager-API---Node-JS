import { Router } from 'express';
import { authRateLimit } from '../../middlewares/rate-limit.ts';
import { authController } from './auth.controller.ts';

// Routes عامة (ما بتحتاج توكن)، بس عليها rate limit أشد ضد تخمين كلمات السر
export const authRoutes = Router();

authRoutes.post('/register', authRateLimit, authController.register);
authRoutes.post('/login', authRateLimit, authController.login);
authRoutes.post('/refresh', authRateLimit, authController.refresh);
authRoutes.post('/logout', authController.logout);
