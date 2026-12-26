import type { Prisma } from '@prisma/client';
import type { SubmitReviewInput } from '@documind/contracts';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { prisma } from '../../database/prisma';
import { emitOrgEvent } from '../../jobs/socket-emitter';
import { recordAuditLog } from '../audit/audit.service';
import { ExtractionService } from '../extraction/extraction.service';
import { triggerOrgWebhooks } from '../webhooks/webhooks.dispatcher';

export class ReviewsService {
  constructor(private readonly extractionService = new ExtractionService()) {}

  async getReviewQueue(organizationId: string) {
    return prisma.document.findMany({
      where: {
        organizationId,
        deletedAt: null,
        status: { in: ['REVIEW_REQUIRED', 'COMPLETED'] },
      },
      orderBy: { updatedAt: 'desc' },
      include: {
        uploadedBy: { select: { id: true, fullName: true, email: true } },
        extractions: {
          where: { isCurrent: true },
          take: 1,
          select: {
            id: true,
            versionNumber: true,
            provider: true,
            modelName: true,
            rawNormalizedPayload: true,
            validationSummary: true,
            createdAt: true,
          },
        },
      },
    });
  }

  async submitReview(
    organizationId: string,
    extractionId: string,
    reviewerId: string,
    input: SubmitReviewInput,
    ipAddress?: string,
  ) {
    const initialExtraction = await prisma.extraction.findFirst({
      where: { id: extractionId, organizationId },
    });
    if (!initialExtraction) {
      throw new NotFoundError('Extraction not found');
    }

    if (input.decision === 'REJECTED' && (!input.comment || !input.comment.trim())) {
      throw new BadRequestError('A comment is required when rejecting an extraction');
    }

    let targetExtractionId = initialExtraction.id;
    let fieldChanges: Record<string, unknown> | null = null;

    if (input.updatedPayload) {
      const updated = await this.extractionService.updateFields(
        organizationId,
        initialExtraction.id,
        reviewerId,
        { payload: input.updatedPayload, editReason: 'Edited during human review' },
        ipAddress,
      );
      targetExtractionId = updated.id;
      fieldChanges = {
        previousPayload: initialExtraction.rawNormalizedPayload,
        updatedPayload: input.updatedPayload,
      };
    }

    const nextDocStatus =
      input.decision === 'APPROVED'
        ? 'APPROVED'
        : input.decision === 'REJECTED'
          ? 'REJECTED'
          : 'REVIEW_REQUIRED';

    const review = await prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data: {
          organizationId,
          extractionId: targetExtractionId,
          reviewerId,
          decision: input.decision,
          comment: input.comment ?? null,
          fieldChanges: (fieldChanges ?? undefined) as Prisma.InputJsonValue | undefined,
        },
        include: {
          reviewer: { select: { id: true, fullName: true, email: true } },
        },
      });

      await tx.document.update({
        where: { id: initialExtraction.documentId },
        data: { status: nextDocStatus },
      });

      return created;
    });

    await recordAuditLog({
      organizationId,
      actorUserId: reviewerId,
      action:
        input.decision === 'APPROVED'
          ? 'review.approved'
          : input.decision === 'REJECTED'
            ? 'review.rejected'
            : 'review.changes_requested',
      resourceType: 'Review',
      resourceId: review.id,
      metadata: {
        documentId: initialExtraction.documentId,
        extractionId: targetExtractionId,
        decision: input.decision,
      },
      ipAddress,
    });

    await emitOrgEvent(organizationId, 'document:updated', {
      documentId: initialExtraction.documentId,
      status: nextDocStatus,
    });

    if (input.decision === 'APPROVED' || input.decision === 'REJECTED') {
      await triggerOrgWebhooks({
        organizationId,
        eventType: input.decision === 'APPROVED' ? 'review.approved' : 'review.rejected',
        payload: {
          documentId: initialExtraction.documentId,
          extractionId: targetExtractionId,
          reviewId: review.id,
          decision: input.decision,
          comment: review.comment,
        },
      });
    }

    return { review, documentStatus: nextDocStatus };
  }

  async getDocumentReviews(organizationId: string, documentId: string) {
    const doc = await prisma.document.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
      select: { id: true },
    });
    if (!doc) throw new NotFoundError('Document not found');

    return prisma.review.findMany({
      where: {
        organizationId,
        extraction: { documentId },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        reviewer: { select: { id: true, fullName: true, email: true } },
        extraction: { select: { id: true, versionNumber: true } },
      },
    });
  }
}
