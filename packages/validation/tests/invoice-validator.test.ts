import { describe, expect, it } from 'vitest';
import type { InvoicePayload } from '@documind/contracts';
import { validateInvoicePayload } from '../src/invoice-validator';

const validInvoice: InvoicePayload = {
  documentType: 'invoice',
  invoiceNumber: 'INV-2026-101',
  vendor: {
    name: 'Acme Cloud Services Pvt Ltd',
    gstin: '27AABCU9603R1ZM',
  },
  invoiceDate: '2026-10-15',
  dueDate: '2026-11-15',
  currency: 'INR',
  subtotal: 10000,
  tax: 1800,
  taxDetails: {
    cgst: 900,
    sgst: 900,
    igst: 0,
  },
  total: 11800,
  lineItems: [
    {
      description: 'Annual Platform Subscription',
      quantity: 2,
      unitPrice: 5000,
      amount: 10000,
    },
  ],
};

describe('validateInvoicePayload', () => {
  it('passes a mathematically consistent invoice with valid GSTIN and dates', () => {
    const result = validateInvoicePayload(validInvoice);
    expect(result.isValid).toBe(true);
    expect(result.requiresReview).toBe(false);
    expect(result.errors).toHaveLength(0);
    expect(result.warnings).toHaveLength(0);
  });

  it('catches subtotal + tax != total mismatch and requires review', () => {
    const badTotal: InvoicePayload = { ...validInvoice, total: 12000 };
    const result = validateInvoicePayload(badTotal);
    expect(result.isValid).toBe(false);
    expect(result.requiresReview).toBe(true);
    expect(result.errors.some((e) => e.code === 'TOTAL_MISMATCH')).toBe(true);
  });

  it('catches line item quantity * unitPrice != amount mismatch', () => {
    const badLine: InvoicePayload = {
      ...validInvoice,
      lineItems: [{ description: 'Item', quantity: 3, unitPrice: 5000, amount: 10000 }],
    };
    const result = validateInvoicePayload(badLine);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.code === 'LINE_ITEM_MATH_MISMATCH')).toBe(true);
  });

  it('catches invalid GSTIN format and invalid calendar date', () => {
    const badMeta: InvoicePayload = {
      ...validInvoice,
      invoiceDate: '2026-02-30',
      vendor: { name: 'Test Vendor', gstin: 'INVALID123' },
    };
    const result = validateInvoicePayload(badMeta);
    expect(result.isValid).toBe(false);
    expect(result.errors.some((e) => e.code === 'INVALID_INVOICE_DATE')).toBe(true);
    expect(result.errors.some((e) => e.code === 'INVALID_GSTIN_FORMAT')).toBe(true);
  });

  it('flags duplicate invoice numbers and uncertain AI fields for review', () => {
    const result = validateInvoicePayload(validInvoice, {
      duplicateInvoiceMatch: { documentId: 'doc-123', invoiceNumber: 'INV-2026-101' },
      fieldEvidence: [
        {
          fieldPath: 'invoiceNumber',
          fieldValue: 'INV-2026-101',
          valueType: 'STRING',
          isUncertain: true,
          confidenceNote: 'blurry_scan',
        },
      ],
    });
    expect(result.isValid).toBe(true);
    expect(result.requiresReview).toBe(true);
    expect(result.warnings.some((w) => w.code === 'DUPLICATE_INVOICE_NUMBER')).toBe(true);
    expect(result.warnings.some((w) => w.code === 'UNCERTAIN_EXTRACTED_FIELD')).toBe(true);
  });
});
