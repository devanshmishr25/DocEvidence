import crypto from 'node:crypto';
import type { DocumentListQuery } from '@documind/contracts';
import { sha256Hex } from '../../common/crypto';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { validateFileMagicAndMime } from '../../common/file-magic';
import { buildPagination } from '../../common/pagination';
import { env } from '../../config/env';
import { getStorageProvider } from '../../config/storage';
import { prisma } from '../../database/prisma';
import { recordAuditLog } from '../audit/audit.service';
import { ProcessingService } from '../processing/processing.service';
import { DocumentsRepository } from './documents.repository';

export interface UploadedFilePayload {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export class DocumentsService {
  constructor(
    private readonly repo = new DocumentsRepository(),
    private readonly processingService = new ProcessingService(),
  ) {}

  async uploadDocuments(params: {
    organizationId: string;
    userId: string;
    files: UploadedFilePayload[];
    ipAddress?: string;
    autoProcessOverride?: boolean;
  }) {
    if (!params.files.length) {
      throw new BadRequestError('At least one file is required', 'NO_FILES_UPLOADED');
    }

    const org = await prisma.organization.findUnique({
      where: { id: params.organizationId },
      select: { settings: true },
    });
    const orgSettings = (org?.settings as Record<string, unknown> | null) ?? {};
    const autoProcess =
      params.autoProcessOverride ?? (orgSettings.autoProcessOnUpload !== false);

    const storage = getStorageProvider();
    const results: Array<{
      documentId: string;
      title: string;
      status: string;
      duplicateWarning: { existingDocumentId: string; existingTitle: string } | null;
      processingJobId: string | null;
    }> = [];

    for (const file of params.files) {
      if (file.size > env.MAX_FILE_SIZE_BYTES) {
        throw new BadRequestError(
          `File "${file.originalname}" exceeds max allowed size (${env.MAX_FILE_SIZE_BYTES} bytes).`,
          'FILE_TOO_LARGE',
        );
      }

      const validated = validateFileMagicAndMime(
        file.buffer,
        file.mimetype,
        file.originalname,
      );
      if (!validated) {
        throw new BadRequestError(
          `File "${file.originalname}" is not a valid PDF, PNG, or JPEG file.`,
          'INVALID_FILE_TYPE',
        );
      }

      const checksum = sha256Hex(file.buffer);
      const duplicate = await this.repo.findByChecksumInOrg(params.organizationId, checksum);

      const documentId = crypto.randomUUID();
      const versionId = crypto.randomUUID();
      const storageKey = `orgs/${params.organizationId}/docs/${documentId}/${versionId}${validated.extension}`;

      await storage.putObject({
        key: storageKey,
        body: file.buffer,
        contentType: validated.mimeType,
      });

      const { doc, version } = await this.repo.createDocumentWithVersion({
        documentId,
        versionId,
        organizationId: params.organizationId,
        uploadedById: params.userId,
        title: validated.safeDisplayFilename,
        originalFilename: validated.safeDisplayFilename,
        mimeType: validated.mimeType,
        fileSizeBytes: file.size,
        sha256Checksum: checksum,
        storageKey,
      });

      await recordAuditLog({
        organizationId: params.organizationId,
        actorUserId: params.userId,
        action: 'document.uploaded',
        resourceType: 'Document',
        resourceId: doc.id,
        metadata: {
          filename: validated.safeDisplayFilename,
          mimeType: validated.mimeType,
          fileSizeBytes: file.size,
          duplicateOf: duplicate?.document.id ?? null,
        },
        ipAddress: params.ipAddress,
      });

      let jobId: string | null = null;
      if (autoProcess) {
        const job = await this.processingService.startProcessing({
          organizationId: params.organizationId,
          documentId: doc.id,
          documentVersionId: version.id,
          actorUserId: params.userId,
        });
        jobId = job.id;
      }

      results.push({
        documentId: doc.id,
        title: doc.title,
        status: autoProcess ? 'PROCESSING' : doc.status,
        duplicateWarning: duplicate
          ? {
              existingDocumentId: duplicate.document.id,
              existingTitle: duplicate.document.title,
            }
          : null,
        processingJobId: jobId,
      });
    }

    return results;
  }

  async listDocuments(organizationId: string, query: DocumentListQuery) {
    const { total, items } = await this.repo.listInOrg(organizationId, query);
    return {
      items,
      pagination: buildPagination(query.page, query.limit, total),
    };
  }

  async getDocument(organizationId: string, documentId: string) {
    const doc = await this.repo.findByIdInOrg(organizationId, documentId);
    if (!doc) {
      throw new NotFoundError('Document not found');
    }
    return doc;
  }

  async getDocumentStreamPayload(organizationId: string, documentId: string) {
    const found = await this.repo.findVersionForDownload(organizationId, documentId);
    if (!found) {
      throw new NotFoundError('Document not found');
    }
    const storage = getStorageProvider();
    const buffer = await storage.getObjectBuffer(found.version.storageKey);
    return {
      buffer,
      mimeType: found.version.mimeType,
      filename: found.version.originalFilename,
    };
  }

  async deleteDocument(
    organizationId: string,
    documentId: string,
    actorUserId: string,
    ipAddress?: string,
  ) {
    const existing = await this.repo.findVersionForDownload(organizationId, documentId);
    if (!existing) {
      throw new NotFoundError('Document not found');
    }

    await this.repo.softDeleteInOrg(organizationId, documentId);

    // Best-effort storage cleanup for current version (keep audit intact)
    try {
      await getStorageProvider().deleteObject(existing.version.storageKey);
    } catch {
      // Non-fatal if storage object already missing
    }

    await recordAuditLog({
      organizationId,
      actorUserId,
      action: 'document.deleted',
      resourceType: 'Document',
      resourceId: documentId,
      ipAddress,
    });
  }
}
