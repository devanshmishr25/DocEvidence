import type { Prisma } from '@prisma/client';
import { decryptSecret, signWebhookPayload } from '../../common/crypto';
import { logger } from '../../config/logger';
import { prisma } from '../../database/prisma';
import { getQueueDispatcher } from '../../jobs/queue';

export async function triggerOrgWebhooks(params: {
  organizationId: string;
  eventType: string;
  payload: Record<string, unknown>;
}): Promise<void> {
  const endpoints = await prisma.webhookEndpoint.findMany({
    where: {
      organizationId: params.organizationId,
      isActive: true,
      events: { has: params.eventType },
    },
  });

  for (const endpoint of endpoints) {
    const delivery = await prisma.webhookDelivery.create({
      data: {
        organizationId: params.organizationId,
        webhookEndpointId: endpoint.id,
        eventType: params.eventType,
        payload: params.payload as Prisma.InputJsonValue,
        status: 'PENDING',
      },
    });

    await getQueueDispatcher().enqueueWebhookDelivery({
      webhookDeliveryId: delivery.id,
      organizationId: params.organizationId,
    });
  }
}

export async function executeWebhookDelivery(webhookDeliveryId: string): Promise<void> {
  const delivery = await prisma.webhookDelivery.findUnique({
    where: { id: webhookDeliveryId },
    include: { webhookEndpoint: true },
  });

  if (!delivery || !delivery.webhookEndpoint.isActive) return;

  const secret = decryptSecret(delivery.webhookEndpoint.secretEncrypted);
  const timestamp = Math.floor(Date.now() / 1000);
  const bodyObj = {
    id: delivery.id,
    event: delivery.eventType,
    timestamp,
    organizationId: delivery.organizationId,
    data: delivery.payload,
  };
  const bodyJson = JSON.stringify(bodyObj);
  const signature = signWebhookPayload(secret, timestamp, bodyJson);

  let httpStatus: number | null = null;
  let responseBody = '';
  let succeeded = false;

  try {
    const response = await fetch(delivery.webhookEndpoint.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-DocuMind-Event': delivery.eventType,
        'X-DocuMind-Signature': signature,
      },
      body: bodyJson,
      signal: AbortSignal.timeout(10000),
    });

    httpStatus = response.status;
    responseBody = (await response.text()).slice(0, 500);
    succeeded = response.ok;
  } catch (err) {
    responseBody = err instanceof Error ? err.message.slice(0, 500) : 'Network failure';
  }

  await prisma.webhookDelivery.update({
    where: { id: delivery.id },
    data: {
      attemptCount: { increment: 1 },
      httpStatus,
      responseBody,
      status: succeeded ? 'SUCCEEDED' : 'FAILED',
      nextRetryAt: succeeded ? null : new Date(Date.now() + 30_000),
    },
  });

  if (!succeeded) {
    logger.warn('Webhook delivery failed', {
      webhookDeliveryId: delivery.id,
      httpStatus,
    });
    throw new Error(`Webhook delivery returned status ${httpStatus ?? 'network_error'}`);
  }
}
