import type { CreateWebhookInput, UpdateWebhookInput } from '@documind/contracts';
import { encryptSecret, generateOpaqueToken } from '../../common/crypto';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { env } from '../../config/env';
import { prisma } from '../../database/prisma';
import { recordAuditLog } from '../audit/audit.service';

const BLOCKED_INTERNAL_HOSTS = new Set([
  '169.254.169.254',
  'metadata.google.internal',
  'postgres',
  'redis',
  'minio',
  'ai-service',
  'api',
  'worker',
]);

function assertSafeWebhookUrl(rawUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new BadRequestError('Invalid webhook URL', 'INVALID_WEBHOOK_URL');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new BadRequestError('Webhook URL must use http or https', 'INVALID_WEBHOOK_URL');
  }

  const host = parsed.hostname.toLowerCase();
  if (BLOCKED_INTERNAL_HOSTS.has(host)) {
    throw new BadRequestError(
      'Webhook URL cannot target internal or metadata hosts',
      'DISALLOWED_WEBHOOK_HOST',
    );
  }

  if (env.NODE_ENV === 'production') {
    const isPrivateOrLoopback =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host);

    if (isPrivateOrLoopback || parsed.protocol !== 'https:') {
      throw new BadRequestError(
        'Production webhooks must use public HTTPS endpoints',
        'DISALLOWED_WEBHOOK_HOST',
      );
    }
  }
}

export class WebhooksService {
  async list(organizationId: string) {
    return prisma.webhookEndpoint.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        url: true,
        description: true,
        events: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async create(
    organizationId: string,
    actorUserId: string,
    input: CreateWebhookInput,
    ipAddress?: string,
  ) {
    assertSafeWebhookUrl(input.url);
    const rawSecret = `whsec_${generateOpaqueToken(24)}`;
    const secretEncrypted = encryptSecret(rawSecret);

    const endpoint = await prisma.webhookEndpoint.create({
      data: {
        organizationId,
        url: input.url,
        description: input.description ?? null,
        secretEncrypted,
        events: input.events,
      },
      select: {
        id: true,
        url: true,
        description: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
    });

    await recordAuditLog({
      organizationId,
      actorUserId,
      action: 'webhook.created',
      resourceType: 'WebhookEndpoint',
      resourceId: endpoint.id,
      ipAddress,
    });

    return { endpoint, signingSecret: rawSecret };
  }

  async update(
    organizationId: string,
    endpointId: string,
    input: UpdateWebhookInput,
  ) {
    if (input.url) {
      assertSafeWebhookUrl(input.url);
    }
    const existing = await prisma.webhookEndpoint.findFirst({
      where: { id: endpointId, organizationId },
    });
    if (!existing) throw new NotFoundError('Webhook endpoint not found');

    return prisma.webhookEndpoint.update({
      where: { id: existing.id },
      data: {
        ...(input.url ? { url: input.url } : {}),
        ...(input.events ? { events: input.events } : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
      select: {
        id: true,
        url: true,
        description: true,
        events: true,
        isActive: true,
        updatedAt: true,
      },
    });
  }

  async remove(organizationId: string, endpointId: string, actorUserId: string, ipAddress?: string) {
    const existing = await prisma.webhookEndpoint.findFirst({
      where: { id: endpointId, organizationId },
    });
    if (!existing) throw new NotFoundError('Webhook endpoint not found');

    await prisma.webhookEndpoint.delete({ where: { id: existing.id } });
    await recordAuditLog({
      organizationId,
      actorUserId,
      action: 'webhook.deleted',
      resourceType: 'WebhookEndpoint',
      resourceId: endpointId,
      ipAddress,
    });
  }

  async listDeliveries(organizationId: string, endpointId: string) {
    const existing = await prisma.webhookEndpoint.findFirst({
      where: { id: endpointId, organizationId },
    });
    if (!existing) throw new NotFoundError('Webhook endpoint not found');

    return prisma.webhookDelivery.findMany({
      where: { organizationId, webhookEndpointId: endpointId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }
}
