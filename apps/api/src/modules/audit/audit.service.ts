import type { Prisma } from '@prisma/client';
import { prisma } from '../../database/prisma';

export interface RecordAuditParams {
  organizationId?: string | null;
  actorUserId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

export async function recordAuditLog(params: RecordAuditParams): Promise<void> {
  await prisma.auditLog.create({
    data: {
      organizationId: params.organizationId ?? null,
      actorUserId: params.actorUserId ?? null,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId ?? null,
      metadata: params.metadata ?? {},
      ipAddress: params.ipAddress ?? null,
    },
  });
}

export async function listAuditLogs(organizationId: string, limit = 50) {
  return prisma.auditLog.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    take: Math.min(limit, 100),
    include: {
      actor: { select: { id: true, fullName: true, email: true } },
    },
  });
}
