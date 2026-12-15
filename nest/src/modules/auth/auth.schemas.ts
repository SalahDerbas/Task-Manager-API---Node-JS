import { z } from 'zod';

// نفس الـ schemas تبع نسخة Express حرفياً (≈ FormRequest rules)
const email = z.string().trim().toLowerCase().pipe(z.email('email must be a valid email address'));

const newPassword = z
  .string()
  .min(8, 'password must be at least 8 characters')
  .max(128, 'password must be at most 128 characters')
  .regex(/[A-Za-z]/, 'password must contain at least one letter')
  .regex(/\d/, 'password must contain at least one number');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'name must be at least 2 characters').max(100),
  email,
  password: newPassword,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'password is required').max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20, 'refreshToken is required').max(200),
});

export type RegisterInput = z.output<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;
export type RefreshInput = z.output<typeof refreshSchema>;
