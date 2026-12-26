import crypto from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type { JobListQuery } from '@documind/contracts';
import { validateInvoicePayload } from '@documind/validation';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { buildPagination } from '../../common/pagination';
import { logger } from '../../config/logger';
import { getStorageProvider } from '../../config/storage';
import { prisma } from '../../database/prisma';
import { getQueueDispatcher } from '../../jobs/queue';
import { emitOrgEvent } from '../../jobs/socket-emitter';
import { recordAuditLog } from '../audit/audit.service';
import { triggerOrgWebhooks } from '../webhooks/webhooks.dispatcher';
import { AiServiceClientError, getAiServiceClient } from './ai-client';

function chunkText(text: string, maxChars = 900): string[] {
  const cleaned = text.trim();
  if (!cleaned) return [];
  const chunks: string[] = [];
  for (let i = 0; i < cleaned.length; i += maxChars) {
    chunks.push(cleaned.slice(i, i + maxChars));
  }
  return chunks;
}

export class ProcessingService {
  async startProcessing(params: {
    organizationId: string;
    documentId: string;
    documentVersionId?: string;
    actorUserId: string;
  }) {
    const doc = await prisma.document.findFirst({
      where: {
        id: params.documentId,
        organizationId: params.organizationId,
        deletedAt: null,
      },
      include: {
        versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
      },
    });

    if (!doc) {
      throw new NotFoundError('Document not found');
    }

    const versionId = params.documentVersionId ?? doc.currentVersionId ?? doc.versions[0]?.id;
    if (!versionId) {
      throw new BadRequestError('Document has no uploaded file version');
    }

    const jobId = crypto.randomUUID();
    const job = await prisma.$transaction(async (tx) => {
      const created = await tx.processingJob.create({
        data: {
          id: jobId,
          organizationId: params.organizationId,
          documentId: doc.id,
          documentVersionId: versionId,
          queueJobId: jobId,
          status: 'QUEUED',
          currentStage: 'Queued for AI extraction',
        },
      });
      await tx.document.update({
        where: { id: doc.id },
        data: { status: 'PROCESSING' },
      });
      return created;
    });

    await getQueueDispatcher().enqueueDocumentProcessing({
      processingJobId: job.id,
      organizationId: params.organizationId,
      documentId: doc.id,
      documentVersionId: versionId,
    });

    await emitOrgEvent(params.organizationId, 'job:status', {
      jobId: job.id,
      documentId: doc.id,
      status: 'QUEUED',
      stage: job.currentStage,
      updatedAt: new Date().toISOString(),
    });

    await recordAuditLog({
      organizationId: params.organizationId,
      actorUserId: params.actorUserId,
      action: 'processing_job.created',
      resourceType: 'ProcessingJob',
      resourceId: job.id,
      metadata: { documentId: doc.id },
    });

    return job;
  }

  async listJobs(organizationId: string, query: JobListQuery) {
    const where = {
      organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.documentId ? { documentId: query.documentId } : {}),
    };

    const [total, items] = await Promise.all([
      prisma.processingJob.count({ where }),
      prisma.processingJob.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          document: { select: { id: true, title: true, documentType: true } },
        },
      }),
    ]);

    return {
      items,
      pagination: buildPagination(query.page, query.limit, total),
    };
  }

  async getJob(organizationId: string, jobId: string) {
    const job = await prisma.processingJob.findFirst({
      where: { id: jobId, organizationId },
      include: {
        document: { select: { id: true, title: true, status: true } },
        documentVersion: {
          select: {
            id: true,
            versionNumber: true,
            originalFilename: true,
            mimeType: true,
            fileSizeBytes: true,
          },
        },
      },
    });
    if (!job) {
      throw new NotFoundError('Processing job not found');
    }
    return job;
  }

  async retryJob(organizationId: string, jobId: string, actorUserId: string) {
    const existing = await prisma.processingJob.findFirst({
      where: { id: jobId, organizationId },
    });
    if (!existing) {
      throw new NotFoundError('Processing job not found');
    }
    if (existing.status !== 'FAILED') {
      throw new BadRequestError('Only FAILED jobs can be retried', 'JOB_NOT_ELIGIBLE_FOR_RETRY');
    }

    return this.startProcessing({
      organizationId,
      documentId: existing.documentId,
      documentVersionId: existing.documentVersionId,
      actorUserId,
    });
  }

  async executeProcessingJob(processingJobId: string): Promise<void> {
    const job = await prisma.processingJob.findUnique({
      where: { id: processingJobId },
      include: {
        document: true,
        documentVersion: true,
        extraction: true,
      },
    });

    if (!job) {
      logger.warn('Processing job missing from DB', { processingJobId });
      return;
    }

    // Idempotency guard: if extraction already exists for this job, skip duplicate execution
    if (job.extraction) {
      logger.info('Skipping already-extracted job (idempotency)', { processingJobId });
      return;
    }

    const startedAt = new Date();
    await prisma.processingJob.update({
      where: { id: job.id },
      data: {
        status: 'PROCESSING',
        currentStage: 'Running OCR and AI extraction',
        attemptCount: { increment: 1 },
        startedAt,
        errorCode: null,
        errorMessage: null,
      },
    });

    await emitOrgEvent(job.organizationId, 'job:status', {
      jobId: job.id,
      documentId: job.documentId,
      status: 'PROCESSING',
      stage: 'Running OCR and AI extraction',
      updatedAt: new Date().toISOString(),
    });

    try {
      const fileBuffer = await getStorageProvider().getObjectBuffer(
        job.documentVersion.storageKey,
      );

      const aiResponse = await getAiServiceClient().processInvoice({
        buffer: fileBuffer,
        mimeType: job.documentVersion.mimeType,
        filename: job.documentVersion.originalFilename,
      });

      await prisma.processingJob.update({
        where: { id: job.id },
        data: {
          status: 'VALIDATION_PENDING',
          currentStage: 'Running deterministic invoice validation',
        },
      });

      // Check duplicate invoice number within organization (excluding current document)
      let duplicateMatch: { documentId: string; invoiceNumber: string } | null = null;
      if (aiResponse.payload.invoiceNumber) {
        const existingDup = await prisma.extraction.findFirst({
          where: {
            organizationId: job.organizationId,
            isCurrent: true,
            documentId: { not: job.documentId },
            rawNormalizedPayload: {
              path: ['invoiceNumber'],
              equals: aiResponse.payload.invoiceNumber,
            },
          },
          select: { documentId: true },
        });
        if (existingDup) {
          duplicateMatch = {
            documentId: existingDup.documentId,
            invoiceNumber: aiResponse.payload.invoiceNumber,
          };
        }
      }

      const validationSummary = validateInvoicePayload(aiResponse.payload, {
        duplicateInvoiceMatch: duplicateMatch,
        fieldEvidence: aiResponse.evidence,
      });

      const finalJobStatus =
        aiResponse.classification !== 'invoice' || validationSummary.requiresReview
          ? 'REVIEW_REQUIRED'
          : 'COMPLETED';
      const finalDocStatus = finalJobStatus === 'REVIEW_REQUIRED' ? 'REVIEW_REQUIRED' : 'COMPLETED';
      const completedAt = new Date();
      const durationMs = completedAt.getTime() - startedAt.getTime();

      const combinedOcrText = aiResponse.ocrPages
        .map((p) => `[Page ${p.pageNumber}]\n${p.text}`)
        .join('\n\n');

      const latestExtraction = await prisma.extraction.findFirst({
        where: { documentId: job.documentId },
        orderBy: { versionNumber: 'desc' },
        select: { versionNumber: true },
      });
      const nextVersion = (latestExtraction?.versionNumber ?? 0) + 1;

      await prisma.$transaction(async (tx) => {
        await tx.documentVersion.update({
          where: { id: job.documentVersionId },
          data: { pageCount: aiResponse.pageCount },
        });

        await tx.extraction.updateMany({
          where: { documentId: job.documentId, isCurrent: true },
          data: { isCurrent: false },
        });

        const extraction = await tx.extraction.create({
          data: {
            organizationId: job.organizationId,
            documentId: job.documentId,
            processingJobId: job.id,
            versionNumber: nextVersion,
            provider: aiResponse.provider,
            modelName: aiResponse.modelName,
            extractionMethod: aiResponse.extractionMethod,
            ocrUsed: aiResponse.ocrUsed,
            ocrText: combinedOcrText || null,
            rawNormalizedPayload: aiResponse.payload as unknown as Prisma.InputJsonValue,
            validationSummary: validationSummary as unknown as Prisma.InputJsonValue,
            isCurrent: true,
          },
        });

        if (aiResponse.evidence.length > 0) {
          await tx.extractedField.createMany({
            data: aiResponse.evidence.map((ev) => ({
              extractionId: extraction.id,
              fieldPath: ev.fieldPath,
              fieldValue: ev.fieldValue ?? null,
              valueType: ev.valueType,
              isUncertain: ev.isUncertain,
              confidenceScore: ev.confidenceScore ?? null,
              confidenceNote: ev.confidenceNote,
              sourcePage: ev.sourcePage ?? null,
              supportingText: ev.supportingText ?? null,
              boundingBox: (ev.boundingBox ?? undefined) as Prisma.InputJsonValue | undefined,
            })),
          });
        }

        await tx.document.update({
          where: { id: job.documentId },
          data: {
            documentType: aiResponse.classification === 'invoice' ? 'INVOICE' : 'UNKNOWN',
            status: finalDocStatus,
          },
        });

        await tx.processingJob.update({
          where: { id: job.id },
          data: {
            status: finalJobStatus,
            currentStage:
              finalJobStatus === 'REVIEW_REQUIRED'
                ? 'Flagged for human review'
                : 'Extraction & validation completed',
            completedAt,
            durationMs,
          },
        });

        // Index text chunks for semantic search / RAG (Phase 6)
        await tx.documentChunk.deleteMany({
          where: { organizationId: job.organizationId, documentId: job.documentId },
        });
        const textToIndex =
          combinedOcrText.trim() ||
          JSON.stringify(aiResponse.payload, null, 2);
        const pieces = chunkText(textToIndex);
        if (pieces.length > 0) {
          await tx.documentChunk.createMany({
            data: pieces.map((content, idx) => ({
              organizationId: job.organizationId,
              documentId: job.documentId,
              pageNumber: 1,
              chunkIndex: idx,
              content,
            })),
          });
        }
      });

      // Best-effort embeddings generation (does not fail invoice processing if embeddings are disabled)
      try {
        const chunks = await prisma.documentChunk.findMany({
          where: { organizationId: job.organizationId, documentId: job.documentId },
          orderBy: { chunkIndex: 'asc' },
        });
        if (chunks.length > 0) {
          const vectors = await getAiServiceClient().embedTexts(chunks.map((c) => c.content));
          for (let i = 0; i < chunks.length; i += 1) {
            const vec = vectors[i];
            const chunk = chunks[i];
            if (vec && chunk) {
              await prisma.documentChunk.update({
                where: { id: chunk.id },
                data: { embeddingJson: vec },
              });
            }
          }
        }
      } catch (embedErr) {
        logger.debug('Skipped chunk embedding generation', {
          documentId: job.documentId,
          reason: embedErr instanceof Error ? embedErr.message : String(embedErr),
        });
      }

      await emitOrgEvent(job.organizationId, 'job:status', {
        jobId: job.id,
        documentId: job.documentId,
        status: finalJobStatus,
        stage:
          finalJobStatus === 'REVIEW_REQUIRED'
            ? 'Flagged for human review'
            : 'Extraction & validation completed',
        updatedAt: completedAt.toISOString(),
      });

      await triggerOrgWebhooks({
        organizationId: job.organizationId,
        eventType:
          finalJobStatus === 'REVIEW_REQUIRED'
            ? 'extraction.review_required'
            : 'job.completed',
        payload: {
          documentId: job.documentId,
          jobId: job.id,
          status: finalJobStatus,
          validationSummary,
        },
      });
    } catch (err) {
      const completedAt = new Date();
      const durationMs = completedAt.getTime() - startedAt.getTime();
      const errorCode =
        err instanceof AiServiceClientError ? err.code : 'PROCESSING_ERROR';
      const errorMessage =
        err instanceof Error ? err.message.slice(0, 500) : 'Unexpected processing failure';
      const retryable = err instanceof AiServiceClientError ? err.retryable : true;

      await prisma.$transaction(async (tx) => {
        await tx.processingJob.update({
          where: { id: job.id },
          data: {
            status: 'FAILED',
            currentStage: 'Processing failed',
            errorCode,
            errorMessage,
            completedAt,
            durationMs,
          },
        });
        await tx.document.update({
          where: { id: job.documentId },
          data: { status: 'FAILED' },
        });
      });

      await emitOrgEvent(job.organizationId, 'job:status', {
        jobId: job.id,
        documentId: job.documentId,
        status: 'FAILED',
        stage: 'Processing failed',
        errorMessage,
        updatedAt: completedAt.toISOString(),
      });

      await triggerOrgWebhooks({
        organizationId: job.organizationId,
        eventType: 'job.failed',
        payload: {
          documentId: job.documentId,
          jobId: job.id,
          errorCode,
          errorMessage,
        },
      });

      if (retryable) {
        throw err;
      }
    }
  }
}
