import { z } from 'zod';
import { OrganizationRoleSchema } from './common';

export const RegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  organizationName: z.string().trim().min(2).max(100).optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required').toLowerCase(),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  token: z.string().min(10, 'Reset token is required'),
  password: RegisterSchema.shape.password,
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const ChangePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: RegisterSchema.shape.password,
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordSchema>;

export const MembershipSummarySchema = z.object({
  organizationId: z.string().uuid(),
  organizationName: z.string(),
  organizationSlug: z.string(),
  role: OrganizationRoleSchema,
});
export type MembershipSummary = z.infer<typeof MembershipSummarySchema>;

export interface AuthResponse {
  accessToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
  };
  memberships: MembershipSummary[];
  activeOrganizationId: string | null;
}
