import type { CreateApiKeyInput } from '@documind/contracts';
import { generateApiKey } from '../../common/crypto';
import { NotFoundError } from '../../common/errors';
import { prisma } from '../../database/prisma';
import { recordAuditLog } from '../audit/audit.service';

export class ApiKeysService {
  async list(organizationId: string) {
    return prisma.apiKey.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        lastUsedAt: true,
        revokedAt: true,
        expiresAt: true,
        createdAt: true,
        createdBy: { select: { id: true, fullName: true, email: true } },
      },
    });
  }

  async create(
    organizationId: string,
    actorUserId: string,
    input: CreateApiKeyInput,
    ipAddress?: string,
  ) {
    const { plaintext, prefix, hash } = generateApiKey();
    const expiresAt = input.expiresInDays
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const record = await prisma.apiKey.create({
      data: {
        organizationId,
        createdById: actorUserId,
        name: input.name,
        keyPrefix: prefix,
        keyHash: hash,
        expiresAt,
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    await recordAuditLog({
      organizationId,
      actorUserId,
      action: 'api_key.created',
      resourceType: 'ApiKey',
      resourceId: record.id,
      metadata: { name: input.name, keyPrefix: prefix },
      ipAddress,
    });

    // Plaintext key is returned ONCE at creation time and never stored or shown again.
    return { apiKey: record, plaintextKey: plaintext };
  }

  async revoke(
    organizationId: string,
    keyId: string,
    actorUserId: string,
    ipAddress?: string,
  ) {
    const existing = await prisma.apiKey.findFirst({
      where: { id: keyId, organizationId },
    });
    if (!existing) throw new NotFoundError('API key not found');

    if (existing.revokedAt) {
      return { id: existing.id, revokedAt: existing.revokedAt };
    }

    const updated = await prisma.apiKey.update({
      where: { id: existing.id },
      data: { revokedAt: new Date() },
      select: { id: true, revokedAt: true },
    });

    await recordAuditLog({
      organizationId,
      actorUserId,
      action: 'api_key.revoked',
      resourceType: 'ApiKey',
      resourceId: existing.id,
      ipAddress,
    });

    return updated;
  }

  async listUsageLogs(organizationId: string) {
    return prisma.apiUsageLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        apiKey: { select: { id: true, name: true, keyPrefix: true } },
      },
    });
  }
}
