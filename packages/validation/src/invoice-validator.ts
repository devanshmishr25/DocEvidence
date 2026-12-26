import type {
  FieldEvidence,
  InvoicePayload,
  ValidationIssue,
  ValidationSummary,
} from '@documind/contracts';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const SUPPORTED_CURRENCIES = new Set([
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AUD',
  'CAD',
  'SGD',
  'AED',
  'JPY',
  'CHF',
]);

const AMOUNT_TOLERANCE = 0.05;

function isValidIsoDate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const parts = value.split('-').map(Number);
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 0;
  const day = parts[2] ?? 0;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface InvoiceValidationContext {
  duplicateInvoiceMatch?: {
    documentId: string;
    invoiceNumber: string;
  } | null;
  fieldEvidence?: FieldEvidence[];
}

export function validateInvoicePayload(
  payload: InvoicePayload,
  context: InvoiceValidationContext = {},
): ValidationSummary {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];
  const checksRun: string[] = [];

  // 1. Document classification sanity check
  checksRun.push('document_classification');
  if (payload.documentType !== 'invoice') {
    errors.push({
      code: 'UNSUPPORTED_DOCUMENT_TYPE',
      severity: 'error',
      fieldPath: 'documentType',
      message: 'Document was not classified as an invoice.',
    });
  }

  // 2. Required fields
  checksRun.push('required_fields');
  if (!payload.invoiceNumber || !payload.invoiceNumber.trim()) {
    errors.push({
      code: 'MISSING_INVOICE_NUMBER',
      severity: 'error',
      fieldPath: 'invoiceNumber',
      message: 'Invoice number is missing or unreadable.',
    });
  }
  if (!payload.vendor?.name || !payload.vendor.name.trim()) {
    errors.push({
      code: 'MISSING_VENDOR_NAME',
      severity: 'error',
      fieldPath: 'vendor.name',
      message: 'Vendor name is missing or unreadable.',
    });
  }
  if (payload.total === null || payload.total === undefined || Number.isNaN(payload.total)) {
    errors.push({
      code: 'MISSING_TOTAL_AMOUNT',
      severity: 'error',
      fieldPath: 'total',
      message: 'Invoice total amount is missing or unreadable.',
    });
  }
  if (!payload.invoiceDate) {
    warnings.push({
      code: 'MISSING_INVOICE_DATE',
      severity: 'warning',
      fieldPath: 'invoiceDate',
      message: 'Invoice date could not be extracted.',
    });
  }
  if (!payload.currency) {
    warnings.push({
      code: 'MISSING_CURRENCY',
      severity: 'warning',
      fieldPath: 'currency',
      message: 'Currency code could not be determined.',
    });
  }

  // 3. Date validation
  checksRun.push('date_validation');
  if (payload.invoiceDate && !isValidIsoDate(payload.invoiceDate)) {
    errors.push({
      code: 'INVALID_INVOICE_DATE',
      severity: 'error',
      fieldPath: 'invoiceDate',
      message: `Invoice date "${payload.invoiceDate}" is not a valid YYYY-MM-DD date.`,
    });
  }
  if (payload.dueDate) {
    if (!isValidIsoDate(payload.dueDate)) {
      errors.push({
        code: 'INVALID_DUE_DATE',
        severity: 'error',
        fieldPath: 'dueDate',
        message: `Due date "${payload.dueDate}" is not a valid YYYY-MM-DD date.`,
      });
    } else if (
      payload.invoiceDate &&
      isValidIsoDate(payload.invoiceDate) &&
      payload.dueDate < payload.invoiceDate
    ) {
      warnings.push({
        code: 'DUE_DATE_BEFORE_INVOICE_DATE',
        severity: 'warning',
        fieldPath: 'dueDate',
        message: `Due date (${payload.dueDate}) precedes invoice date (${payload.invoiceDate}).`,
      });
    }
  }

  // 4. Currency validation
  checksRun.push('currency_validation');
  if (payload.currency) {
    const normalizedCurrency = payload.currency.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(normalizedCurrency) || !SUPPORTED_CURRENCIES.has(normalizedCurrency)) {
      warnings.push({
        code: 'UNRECOGNIZED_CURRENCY',
        severity: 'warning',
        fieldPath: 'currency',
        message: `Currency "${payload.currency}" is not in the standard ISO-4217 allowlist.`,
      });
    }
  }

  // 5. Non-negative numeric sanity
  checksRun.push('numeric_sign_validation');
  if (payload.subtotal !== null && payload.subtotal < 0) {
    errors.push({
      code: 'NEGATIVE_SUBTOTAL',
      severity: 'error',
      fieldPath: 'subtotal',
      message: 'Subtotal cannot be negative.',
    });
  }
  if (payload.tax !== null && payload.tax < 0) {
    errors.push({
      code: 'NEGATIVE_TAX',
      severity: 'error',
      fieldPath: 'tax',
      message: 'Tax amount cannot be negative.',
    });
  }
  if (payload.total !== null && payload.total < 0) {
    errors.push({
      code: 'NEGATIVE_TOTAL',
      severity: 'error',
      fieldPath: 'total',
      message: 'Total amount cannot be negative.',
    });
  }

  // 6. Line item consistency
  checksRun.push('line_item_consistency');
  let lineItemsAmountSum = 0;
  let allLineItemsHaveAmounts = payload.lineItems.length > 0;

  payload.lineItems.forEach((item, index) => {
    if (item.quantity !== null && item.quantity < 0) {
      errors.push({
        code: 'NEGATIVE_LINE_QUANTITY',
        severity: 'error',
        fieldPath: `lineItems[${index}].quantity`,
        message: `Line item ${index + 1} has a negative quantity.`,
      });
    }
    if (item.unitPrice !== null && item.unitPrice < 0) {
      errors.push({
        code: 'NEGATIVE_LINE_UNIT_PRICE',
        severity: 'error',
        fieldPath: `lineItems[${index}].unitPrice`,
        message: `Line item ${index + 1} has a negative unit price.`,
      });
    }
    if (item.amount === null || item.amount === undefined) {
      allLineItemsHaveAmounts = false;
    } else {
      lineItemsAmountSum += item.amount;
      if (item.quantity !== null && item.unitPrice !== null) {
        const expectedAmount = round2(item.quantity * item.unitPrice);
        if (Math.abs(expectedAmount - item.amount) > AMOUNT_TOLERANCE) {
          errors.push({
            code: 'LINE_ITEM_MATH_MISMATCH',
            severity: 'error',
            fieldPath: `lineItems[${index}].amount`,
            message: `Line item ${index + 1}: ${item.quantity} x ${item.unitPrice} = ${expectedAmount}, but extracted amount is ${item.amount}.`,
          });
        }
      }
    }
  });

  // 7. Subtotal consistency
  checksRun.push('subtotal_calculation');
  if (payload.lineItems.length > 0 && allLineItemsHaveAmounts && payload.subtotal !== null) {
    const roundedSum = round2(lineItemsAmountSum);
    if (Math.abs(roundedSum - payload.subtotal) > AMOUNT_TOLERANCE) {
      errors.push({
        code: 'SUBTOTAL_MISMATCH',
        severity: 'error',
        fieldPath: 'subtotal',
        message: `Sum of line items (${roundedSum}) does not match extracted subtotal (${payload.subtotal}).`,
      });
    }
  }

  // 8. Tax breakdown consistency
  checksRun.push('tax_calculation');
  if (payload.taxDetails && payload.tax !== null) {
    const cgst = payload.taxDetails.cgst ?? 0;
    const sgst = payload.taxDetails.sgst ?? 0;
    const igst = payload.taxDetails.igst ?? 0;
    const hasComponent =
      payload.taxDetails.cgst != null ||
      payload.taxDetails.sgst != null ||
      payload.taxDetails.igst != null;
    if (hasComponent) {
      const componentSum = round2(cgst + sgst + igst);
      if (Math.abs(componentSum - payload.tax) > AMOUNT_TOLERANCE) {
        warnings.push({
          code: 'TAX_BREAKDOWN_MISMATCH',
          severity: 'warning',
          fieldPath: 'tax',
          message: `CGST+SGST+IGST (${componentSum}) differs from total tax (${payload.tax}).`,
        });
      }
    }
  }

  // 9. Total calculation
  checksRun.push('total_calculation');
  if (payload.subtotal !== null && payload.tax !== null && payload.total !== null) {
    const expectedTotal = round2(payload.subtotal + payload.tax);
    if (Math.abs(expectedTotal - payload.total) > AMOUNT_TOLERANCE) {
      errors.push({
        code: 'TOTAL_MISMATCH',
        severity: 'error',
        fieldPath: 'total',
        message: `Subtotal (${payload.subtotal}) + Tax (${payload.tax}) = ${expectedTotal}, but extracted total is ${payload.total}.`,
      });
    }
  } else if (payload.subtotal !== null && payload.tax === null && payload.total !== null) {
    if (Math.abs(payload.subtotal - payload.total) > AMOUNT_TOLERANCE) {
      warnings.push({
        code: 'SUBTOTAL_TOTAL_DIFF_WITHOUT_TAX',
        severity: 'warning',
        fieldPath: 'tax',
        message: `Subtotal (${payload.subtotal}) differs from total (${payload.total}) while tax is missing.`,
      });
    }
  }

  // 10. GSTIN validation (India GST format when present)
  checksRun.push('gstin_validation');
  if (payload.vendor?.gstin) {
    const gstin = payload.vendor.gstin.trim().toUpperCase();
    if (!GSTIN_RE.test(gstin)) {
      errors.push({
        code: 'INVALID_GSTIN_FORMAT',
        severity: 'error',
        fieldPath: 'vendor.gstin',
        message: `Vendor GSTIN "${payload.vendor.gstin}" does not match the 15-character GSTIN format.`,
      });
    } else {
      const stateCode = Number.parseInt(gstin.slice(0, 2), 10);
      if (stateCode < 1 || stateCode > 38) {
        errors.push({
          code: 'INVALID_GSTIN_STATE_CODE',
          severity: 'error',
          fieldPath: 'vendor.gstin',
          message: `Vendor GSTIN state code "${gstin.slice(0, 2)}" is outside valid range 01-38.`,
        });
      }
    }
  }

  // 11. Duplicate invoice check
  checksRun.push('duplicate_invoice_check');
  if (context.duplicateInvoiceMatch) {
    warnings.push({
      code: 'DUPLICATE_INVOICE_NUMBER',
      severity: 'warning',
      fieldPath: 'invoiceNumber',
      message: `Invoice number "${context.duplicateInvoiceMatch.invoiceNumber}" already exists in another document (${context.duplicateInvoiceMatch.documentId}).`,
    });
  }

  // 12. Uncertain field flags from AI extraction
  checksRun.push('uncertainty_check');
  const uncertainFields = (context.fieldEvidence ?? []).filter((f) => f.isUncertain);
  for (const field of uncertainFields) {
    warnings.push({
      code: 'UNCERTAIN_EXTRACTED_FIELD',
      severity: 'warning',
      fieldPath: field.fieldPath,
      message: `AI flagged field "${field.fieldPath}" as uncertain.`,
    });
  }

  const isValid = errors.length === 0;
  const requiresReview = errors.length > 0 || warnings.length > 0;

  return {
    isValid,
    requiresReview,
    errors,
    warnings,
    checksRun,
  };
}
