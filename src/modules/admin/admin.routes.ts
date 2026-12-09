import { Router } from 'express';
import { authorize } from '../../middlewares/authorize.ts';
import { adminController } from './admin.controller.ts';

// كل هالـ routes للـ admin بس
export const adminRoutes = Router();

adminRoutes.use(authorize('admin'));
adminRoutes.get('/queues', adminController.queues);
adminRoutes.post('/reminders/run', adminController.runReminders);
