import { Queue } from 'bullmq';
import { env } from '../config/env';
import { logger } from '../config/logger';

export const DOCUMENT_QUEUE_NAME = 'document-processing';
export const WEBHOOK_QUEUE_NAME = 'webhook-delivery';

export interface DocumentJobPayload {
  processingJobId: string;
  organizationId: string;
  documentId: string;
  documentVersionId: string;
}

export interface WebhookJobPayload {
  webhookDeliveryId: string;
  organizationId: string;
}

function getRedisConnectionOptions() {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

let docQueue: Queue<DocumentJobPayload> | null = null;
let webhookQueue: Queue<WebhookJobPayload> | null = null;

export function getDocumentProcessingQueue(): Queue<DocumentJobPayload> {
  if (!docQueue) {
    docQueue = new Queue<DocumentJobPayload>(DOCUMENT_QUEUE_NAME, {
      connection: getRedisConnectionOptions(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 3000,
        },
        removeOnComplete: 200,
        removeOnFail: 500,
      },
    });
  }
  return docQueue;
}

export function getWebhookDeliveryQueue(): Queue<WebhookJobPayload> {
  if (!webhookQueue) {
    webhookQueue = new Queue<WebhookJobPayload>(WEBHOOK_QUEUE_NAME, {
      connection: getRedisConnectionOptions(),
      defaultJobOptions: {
        attempts: 4,
        backoff: {
          type: 'exponential',
          delay: 5000,
        },
        removeOnComplete: 200,
        removeOnFail: 500,
      },
    });
  }
  return webhookQueue;
}

export interface QueueDispatcher {
  enqueueDocumentProcessing(payload: DocumentJobPayload): Promise<string | null>;
  enqueueWebhookDelivery(payload: WebhookJobPayload): Promise<void>;
}

const defaultDispatcher: QueueDispatcher = {
  async enqueueDocumentProcessing(payload) {
    try {
      const queue = getDocumentProcessingQueue();
      const job = await queue.add('process-document', payload, {
        jobId: payload.processingJobId,
      });
      return job.id ?? payload.processingJobId;
    } catch (err) {
      logger.warn('Failed to enqueue document processing job to Redis', {
        processingJobId: payload.processingJobId,
        error: err instanceof Error ? err.message : String(err),
      });
      return null;
    }
  },
  async enqueueWebhookDelivery(payload) {
    try {
      const queue = getWebhookDeliveryQueue();
      await queue.add('deliver-webhook', payload, {
        jobId: payload.webhookDeliveryId,
      });
    } catch (err) {
      logger.warn('Failed to enqueue webhook delivery job', {
        webhookDeliveryId: payload.webhookDeliveryId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },
};

let activeDispatcher: QueueDispatcher = defaultDispatcher;

export function getQueueDispatcher(): QueueDispatcher {
  return activeDispatcher;
}

export function setQueueDispatcher(dispatcher: QueueDispatcher): void {
  activeDispatcher = dispatcher;
}

export async function closeQueues(): Promise<void> {
  await Promise.all([
    docQueue?.close().catch(() => {}),
    webhookQueue?.close().catch(() => {}),
  ]);
  docQueue = null;
  webhookQueue = null;
}
