import { z } from 'zod';
import { validatePassword } from './password.js';

const email = z.string().trim().email().max(254);
const password = z.string().superRefine((value, context) => {
  try { validatePassword(value); } catch { context.addIssue({ code: 'custom', message: 'Password must be 12-64 characters and no more than 72 UTF-8 bytes' }); }
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(1024) }).strict();
export const forgotPasswordSchema = z.object({ email }).strict();
export const tokenPasswordSchema = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/), password }).strict();
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1).max(1024), newPassword: password }).strict();

export function parseBody(schema, body) {
  const result = schema.safeParse(body);
  if (!result.success) return null;
  return result.data;
}
