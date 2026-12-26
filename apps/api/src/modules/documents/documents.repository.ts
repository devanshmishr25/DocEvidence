import type { DocumentListQuery, DocumentStatus, DocumentType } from '@documind/contracts';
import { prisma } from '../../database/prisma';

export class DocumentsRepository {
  async findByChecksumInOrg(organizationId: string, sha256Checksum: string) {
    return prisma.documentVersion.findFirst({
      where: {
        organizationId,
        sha256Checksum,
        document: { deletedAt: null },
      },
      include: {
        document: { select: { id: true, title: true, status: true } },
      },
    });
  }

  async createDocumentWithVersion(params: {
    documentId: string;
    versionId: string;
    organizationId: string;
    uploadedById: string;
    title: string;
    originalFilename: string;
    mimeType: string;
    fileSizeBytes: number;
    sha256Checksum: string;
    storageKey: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const doc = await tx.document.create({
        data: {
          id: params.documentId,
          organizationId: params.organizationId,
          uploadedById: params.uploadedById,
          title: params.title,
          documentType: 'INVOICE',
          status: 'UPLOADED',
          currentVersionId: params.versionId,
        },
      });

      const version = await tx.documentVersion.create({
        data: {
          id: params.versionId,
          organizationId: params.organizationId,
          documentId: doc.id,
          versionNumber: 1,
          originalFilename: params.originalFilename,
          mimeType: params.mimeType,
          fileSizeBytes: params.fileSizeBytes,
          sha256Checksum: params.sha256Checksum,
          storageKey: params.storageKey,
        },
      });

      return { doc, version };
    });
  }

  async listInOrg(organizationId: string, query: DocumentListQuery) {
    const where = {
      organizationId,
      deletedAt: null,
      ...(query.documentType ? { documentType: query.documentType as DocumentType } : {}),
      ...(query.status ? { status: query.status as DocumentStatus } : {}),
      ...(query.search
        ? {
            title: { contains: query.search, mode: 'insensitive' as const },
          }
        : {}),
    };

    const [total, items] = await Promise.all([
      prisma.document.count({ where }),
      prisma.document.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        include: {
          uploadedBy: { select: { id: true, fullName: true, email: true } },
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
            select: {
              id: true,
              versionNumber: true,
              originalFilename: true,
              mimeType: true,
              fileSizeBytes: true,
              pageCount: true,
              createdAt: true,
            },
          },
          processingJobs: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: {
              id: true,
              status: true,
              currentStage: true,
              errorMessage: true,
              createdAt: true,
              completedAt: true,
            },
          },
        },
      }),
    ]);

    return { total, items };
  }

  async findByIdInOrg(organizationId: string, documentId: string) {
    return prisma.document.findFirst({
      where: {
        id: documentId,
        organizationId,
        deletedAt: null,
      },
      include: {
        uploadedBy: { select: { id: true, fullName: true, email: true } },
        versions: {
          orderBy: { versionNumber: 'desc' },
          select: {
            id: true,
            versionNumber: true,
            originalFilename: true,
            mimeType: true,
            fileSizeBytes: true,
            sha256Checksum: true,
            pageCount: true,
            createdAt: true,
          },
        },
        processingJobs: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        extractions: {
          where: { isCurrent: true },
          take: 1,
          include: {
            fields: true,
            reviews: {
              orderBy: { createdAt: 'desc' },
              include: {
                reviewer: { select: { id: true, fullName: true, email: true } },
              },
            },
          },
        },
      },
    });
  }

  async findVersionForDownload(organizationId: string, documentId: string) {
    const doc = await prisma.document.findFirst({
      where: { id: documentId, organizationId, deletedAt: null },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
        },
      },
    });
    if (!doc || !doc.versions[0]) return null;
    return { document: doc, version: doc.versions[0] };
  }

  async softDeleteInOrg(organizationId: string, documentId: string) {
    return prisma.document.updateMany({
      where: { id: documentId, organizationId, deletedAt: null },
      data: { deletedAt: new Date() },
    });
  }
}
