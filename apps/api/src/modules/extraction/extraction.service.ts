import type { Prisma } from '@prisma/client';
import type { InvoicePayload, UpdateExtractionFieldsInput } from '@documind/contracts';
import { validateInvoicePayload } from '@documind/validation';
import { NotFoundError } from '../../common/errors';
import { prisma } from '../../database/prisma';
import { recordAuditLog } from '../audit/audit.service';

export class ExtractionService {
  async getCurrentForDocument(organizationId: string, documentId: string) {
    const doc = await prisma.document.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
      select: { id: true, title: true, status: true, documentType: true },
    });
    if (!doc) throw new NotFoundError('Document not found');

    const extraction = await prisma.extraction.findFirst({
      where: { organizationId, documentId, isCurrent: true },
      include: {
        fields: true,
        reviews: {
          orderBy: { createdAt: 'desc' },
          include: {
            reviewer: { select: { id: true, fullName: true, email: true } },
          },
        },
      },
    });

    return { document: doc, extraction };
  }

  async listVersionsForDocument(organizationId: string, documentId: string) {
    const doc = await prisma.document.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!doc) throw new NotFoundError('Document not found');

    return prisma.extraction.findMany({
      where: { organizationId, documentId },
      orderBy: { versionNumber: 'desc' },
      select: {
        id: true,
        versionNumber: true,
        provider: true,
        modelName: true,
        extractionMethod: true,
        editedByHuman: true,
        editReason: true,
        isCurrent: true,
        validationSummary: true,
        createdAt: true,
      },
    });
  }

  async updateFields(
    organizationId: string,
    extractionId: string,
    userId: string,
    input: UpdateExtractionFieldsInput,
    ipAddress?: string,
  ) {
    const existing = await prisma.extraction.findFirst({
      where: { id: extractionId, organizationId },
      include: { fields: true },
    });
    if (!existing) throw new NotFoundError('Extraction not found');

    const validationSummary = validateInvoicePayload(input.payload);
    const latest = await prisma.extraction.findFirst({
      where: { organizationId, documentId: existing.documentId },
      orderBy: { versionNumber: 'desc' },
      select: { versionNumber: true },
    });
    const nextVersion = (latest?.versionNumber ?? existing.versionNumber) + 1;

    const created = await prisma.$transaction(async (tx) => {
      await tx.extraction.updateMany({
        where: { documentId: existing.documentId, isCurrent: true },
        data: { isCurrent: false },
      });

      const nextExtraction = await tx.extraction.create({
        data: {
          organizationId,
          documentId: existing.documentId,
          versionNumber: nextVersion,
          provider: existing.provider,
          modelName: existing.modelName,
          extractionMethod: 'human_edited',
          ocrUsed: existing.ocrUsed,
          ocrText: existing.ocrText,
          rawNormalizedPayload: input.payload as unknown as Prisma.InputJsonValue,
          validationSummary: validationSummary as unknown as Prisma.InputJsonValue,
          isCurrent: true,
          editedByHuman: true,
          editReason: input.editReason ?? 'Manual field correction',
        },
      });

      if (existing.fields.length > 0) {
        await tx.extractedField.createMany({
          data: existing.fields.map((f) => ({
            extractionId: nextExtraction.id,
            fieldPath: f.fieldPath,
            fieldValue: f.fieldValue,
            valueType: f.valueType,
            isUncertain: false,
            confidenceScore: f.confidenceScore,
            confidenceNote: 'human_edited',
            sourcePage: f.sourcePage,
            supportingText: f.supportingText,
            boundingBox: (f.boundingBox ?? undefined) as Prisma.InputJsonValue | undefined,
          })),
        });
      }

      await tx.document.update({
        where: { id: existing.documentId },
        data: {
          status: validationSummary.isValid ? 'COMPLETED' : 'REVIEW_REQUIRED',
        },
      });

      return tx.extraction.findUniqueOrThrow({
        where: { id: nextExtraction.id },
        include: { fields: true },
      });
    });

    await recordAuditLog({
      organizationId,
      actorUserId: userId,
      action: 'extraction.edited',
      resourceType: 'Extraction',
      resourceId: created.id,
      metadata: {
        previousExtractionId: existing.id,
        newVersion: created.versionNumber,
        editReason: input.editReason ?? null,
      },
      ipAddress,
    });

    return created;
  }

  async exportJson(organizationId: string, documentId: string) {
    const { document, extraction } = await this.getCurrentForDocument(organizationId, documentId);
    if (!extraction) {
      throw new NotFoundError('No extraction available for this document');
    }

    const latestApproval = extraction.reviews.find((r) => r.decision === 'APPROVED') ?? null;

    return {
      schemaVersion: '1.0',
      exportedAt: new Date().toISOString(),
      document: {
        id: document.id,
        title: document.title,
        documentType: document.documentType,
        status: document.status,
        isHumanApproved: document.status === 'APPROVED' && Boolean(latestApproval),
      },
      extraction: {
        id: extraction.id,
        versionNumber: extraction.versionNumber,
        provider: extraction.provider,
        modelName: extraction.modelName,
        extractionMethod: extraction.extractionMethod,
        editedByHuman: extraction.editedByHuman,
        createdAt: extraction.createdAt,
      },
      validationSummary: extraction.validationSummary,
      invoice: extraction.rawNormalizedPayload as unknown as InvoicePayload,
    };
  }

  async exportCsv(organizationId: string, documentId: string): Promise<string> {
    const exported = await this.exportJson(organizationId, documentId);
    const inv = exported.invoice;

    const escapeCsv = (value: unknown): string => {
      if (value === null || value === undefined) return '';
      let str = String(value);
      // Prevent spreadsheet formula injection when opened in Excel/Sheets
      if (/^[=+\-@]/.test(str)) {
        str = `'${str}`;
      }
      if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'documentId',
      'documentTitle',
      'documentStatus',
      'isHumanApproved',
      'extractionVersion',
      'invoiceNumber',
      'vendorName',
      'vendorGstin',
      'invoiceDate',
      'dueDate',
      'currency',
      'subtotal',
      'tax',
      'total',
      'lineIndex',
      'lineDescription',
      'lineQuantity',
      'lineUnitPrice',
      'lineAmount',
    ];

    const baseRow = [
      exported.document.id,
      exported.document.title,
      exported.document.status,
      exported.document.isHumanApproved,
      exported.extraction.versionNumber,
      inv.invoiceNumber,
      inv.vendor?.name,
      inv.vendor?.gstin,
      inv.invoiceDate,
      inv.dueDate,
      inv.currency,
      inv.subtotal,
      inv.tax,
      inv.total,
    ];

    const lines = [headers.join(',')];
    if (!inv.lineItems || inv.lineItems.length === 0) {
      lines.push([...baseRow, '', '', '', '', ''].map(escapeCsv).join(','));
    } else {
      inv.lineItems.forEach((item, idx) => {
        lines.push(
          [
            ...baseRow,
            idx + 1,
            item.description,
            item.quantity,
            item.unitPrice,
            item.amount,
          ]
            .map(escapeCsv)
            .join(','),
        );
      });
    }

    return lines.join('\r\n');
  }
}
