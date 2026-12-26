import { z } from 'zod';
import {
  DocumentStatusSchema,
  DocumentTypeSchema,
  JobStatusSchema,
  PaginationQuerySchema,
  ReviewDecisionSchema,
} from './common';
import { InvoicePayloadSchema } from './invoice';

export const DocumentListQuerySchema = PaginationQuerySchema.extend({
  search: z.string().trim().optional(),
  documentType: DocumentTypeSchema.optional(),
  status: DocumentStatusSchema.optional(),
});
export type DocumentListQuery = z.infer<typeof DocumentListQuerySchema>;

export const JobListQuerySchema = PaginationQuerySchema.extend({
  status: JobStatusSchema.optional(),
  documentId: z.string().uuid().optional(),
});
export type JobListQuery = z.infer<typeof JobListQuerySchema>;

export const UpdateExtractionFieldsSchema = z.object({
  payload: InvoicePayloadSchema,
  editReason: z.string().trim().max(500).optional(),
});
export type UpdateExtractionFieldsInput = z.infer<typeof UpdateExtractionFieldsSchema>;

export const SubmitReviewSchema = z.object({
  decision: ReviewDecisionSchema,
  comment: z.string().trim().max(1000).optional(),
  updatedPayload: InvoicePayloadSchema.optional(),
});
export type SubmitReviewInput = z.infer<typeof SubmitReviewSchema>;

export const CreateApiKeySchema = z.object({
  name: z.string().trim().min(2).max(80),
  expiresInDays: z.number().int().min(1).max(365).optional(),
});
export type CreateApiKeyInput = z.infer<typeof CreateApiKeySchema>;

export const WebhookEventTypeSchema = z.enum([
  'document.uploaded',
  'job.completed',
  'job.failed',
  'extraction.review_required',
  'review.approved',
  'review.rejected',
]);
export type WebhookEventType = z.infer<typeof WebhookEventTypeSchema>;

export const CreateWebhookSchema = z.object({
  url: z.string().url('Must be a valid http/https URL'),
  events: z.array(WebhookEventTypeSchema).min(1, 'Select at least one event'),
  description: z.string().trim().max(200).optional(),
});
export type CreateWebhookInput = z.infer<typeof CreateWebhookSchema>;

export const UpdateWebhookSchema = z.object({
  url: z.string().url().optional(),
  events: z.array(WebhookEventTypeSchema).min(1).optional(),
  isActive: z.boolean().optional(),
  description: z.string().trim().max(200).optional(),
});
export type UpdateWebhookInput = z.infer<typeof UpdateWebhookSchema>;

export const SemanticSearchSchema = z.object({
  query: z.string().trim().min(2).max(500),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});
export type SemanticSearchInput = z.infer<typeof SemanticSearchSchema>;

export const RagQuestionSchema = z.object({
  question: z.string().trim().min(3).max(1000),
  documentIds: z.array(z.string().uuid()).max(10).optional(),
});
export type RagQuestionInput = z.infer<typeof RagQuestionSchema>;
