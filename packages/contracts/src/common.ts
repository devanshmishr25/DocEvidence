import { z } from 'zod';

export const OrganizationRoleSchema = z.enum(['OWNER', 'ADMIN', 'MEMBER', 'REVIEWER']);
export type OrganizationRole = z.infer<typeof OrganizationRoleSchema>;

export const DocumentTypeSchema = z.enum(['INVOICE', 'UNKNOWN']);
export type DocumentType = z.infer<typeof DocumentTypeSchema>;

export const DocumentStatusSchema = z.enum([
  'UPLOADED',
  'PROCESSING',
  'REVIEW_REQUIRED',
  'COMPLETED',
  'APPROVED',
  'REJECTED',
  'FAILED',
]);
export type DocumentStatus = z.infer<typeof DocumentStatusSchema>;

export const JobStatusSchema = z.enum([
  'UPLOADED',
  'QUEUED',
  'PROCESSING',
  'OCR_COMPLETED',
  'EXTRACTION_COMPLETED',
  'VALIDATION_PENDING',
  'REVIEW_REQUIRED',
  'COMPLETED',
  'FAILED',
]);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const ReviewDecisionSchema = z.enum(['APPROVED', 'REJECTED', 'CHANGES_REQUESTED']);
export type ReviewDecision = z.infer<typeof ReviewDecisionSchema>;

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
