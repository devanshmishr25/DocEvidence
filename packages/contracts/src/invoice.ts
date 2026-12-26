import { z } from 'zod';

export const InvoiceLineItemSchema = z.object({
  description: z.string().nullable(),
  quantity: z.number().nullable(),
  unitPrice: z.number().nullable(),
  amount: z.number().nullable(),
  taxRate: z.number().nullable().optional(),
  hsnSacCode: z.string().nullable().optional(),
});
export type InvoiceLineItem = z.infer<typeof InvoiceLineItemSchema>;

export const InvoiceVendorSchema = z.object({
  name: z.string().nullable(),
  gstin: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
});
export type InvoiceVendor = z.infer<typeof InvoiceVendorSchema>;

export const InvoiceTaxDetailsSchema = z.object({
  cgst: z.number().nullable().optional(),
  sgst: z.number().nullable().optional(),
  igst: z.number().nullable().optional(),
  totalTax: z.number().nullable().optional(),
  taxRatePercent: z.number().nullable().optional(),
});
export type InvoiceTaxDetails = z.infer<typeof InvoiceTaxDetailsSchema>;

export const InvoicePaymentDetailsSchema = z.object({
  bankName: z.string().nullable().optional(),
  accountNumberMasked: z.string().nullable().optional(),
  ifscOrRouting: z.string().nullable().optional(),
  upiId: z.string().nullable().optional(),
  paymentTerms: z.string().nullable().optional(),
});
export type InvoicePaymentDetails = z.infer<typeof InvoicePaymentDetailsSchema>;

export const InvoicePayloadSchema = z.object({
  documentType: z.enum(['invoice', 'unknown']).default('invoice'),
  invoiceNumber: z.string().nullable(),
  vendor: InvoiceVendorSchema,
  invoiceDate: z.string().nullable(),
  dueDate: z.string().nullable().optional(),
  currency: z.string().nullable(),
  subtotal: z.number().nullable(),
  tax: z.number().nullable(),
  taxDetails: InvoiceTaxDetailsSchema.nullable().optional(),
  total: z.number().nullable(),
  lineItems: z.array(InvoiceLineItemSchema).default([]),
  paymentDetails: InvoicePaymentDetailsSchema.nullable().optional(),
  notes: z.string().nullable().optional(),
});
export type InvoicePayload = z.infer<typeof InvoicePayloadSchema>;

export const FieldEvidenceSchema = z.object({
  fieldPath: z.string(),
  fieldValue: z.string().nullable(),
  valueType: z.enum(['STRING', 'NUMBER', 'DATE', 'CURRENCY', 'JSON', 'NULL']),
  isUncertain: z.boolean().default(false),
  confidenceScore: z.number().min(0).max(1).nullable().optional(),
  confidenceNote: z.string().default('unknown'),
  sourcePage: z.number().int().min(1).nullable().optional(),
  supportingText: z.string().nullable().optional(),
  boundingBox: z
    .object({
      x: z.number(),
      y: z.number(),
      width: z.number(),
      height: z.number(),
    })
    .nullable()
    .optional(),
});
export type FieldEvidence = z.infer<typeof FieldEvidenceSchema>;

export const ValidationIssueSchema = z.object({
  code: z.string(),
  severity: z.enum(['error', 'warning']),
  fieldPath: z.string(),
  message: z.string(),
});
export type ValidationIssue = z.infer<typeof ValidationIssueSchema>;

export const ValidationSummarySchema = z.object({
  isValid: z.boolean(),
  requiresReview: z.boolean(),
  errors: z.array(ValidationIssueSchema),
  warnings: z.array(ValidationIssueSchema),
  checksRun: z.array(z.string()),
});
export type ValidationSummary = z.infer<typeof ValidationSummarySchema>;
