import { z } from 'zod';

// الإيميل بيتنظّف قبل الفحص: " Salah@Example.COM " ← "salah@example.com"
// مشان ما يصير عندنا حسابين لنفس الشخص بسبب حرف كبير
const email = z.string().trim().toLowerCase().pipe(z.email('email must be a valid email address'));

// ≈ Password::min(8)->letters()->numbers()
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

// بالـ login ما منفحص قوة كلمة السر: إذا القواعد تغيّرت، الحسابات القديمة لازم تضل تدخل
export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'password is required').max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20, 'refreshToken is required').max(200),
});

export type RegisterInput = z.output<typeof registerSchema>;
export type LoginInput = z.output<typeof loginSchema>;
