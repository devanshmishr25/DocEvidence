import { z } from 'zod';
import { OrganizationRoleSchema } from './common';

export const CreateOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens')
    .min(2)
    .max(60)
    .optional(),
});
export type CreateOrganizationInput = z.infer<typeof CreateOrganizationSchema>;

export const OrganizationSettingsSchema = z.object({
  autoProcessOnUpload: z.boolean().default(true),
  requireReviewOnLowConfidence: z.boolean().default(true),
  notifyOnJobFailure: z.boolean().default(true),
  notifyOnReviewRequired: z.boolean().default(true),
  defaultCurrency: z.string().trim().length(3).toUpperCase().default('INR'),
});
export type OrganizationSettings = z.infer<typeof OrganizationSettingsSchema>;

export const UpdateOrganizationSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  settings: OrganizationSettingsSchema.partial().optional(),
});
export type UpdateOrganizationInput = z.infer<typeof UpdateOrganizationSchema>;

export const InviteMemberSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  role: OrganizationRoleSchema.refine((r) => r !== 'OWNER', {
    message: 'Cannot assign OWNER role via invitation',
  }),
});
export type InviteMemberInput = z.infer<typeof InviteMemberSchema>;

export const UpdateMemberRoleSchema = z.object({
  role: OrganizationRoleSchema.refine((r) => r !== 'OWNER', {
    message: 'Cannot assign OWNER role directly',
  }),
});
export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleSchema>;
