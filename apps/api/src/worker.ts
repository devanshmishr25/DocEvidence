import { Worker } from 'bullmq';
import { env } from './config/env';
import { logger } from './config/logger';
import { closeRedisClient } from './config/redis';
import { prisma } from './database/prisma';
import {
  DOCUMENT_QUEUE_NAME,
  WEBHOOK_QUEUE_NAME,
  type DocumentJobPayload,
  type WebhookJobPayload,
} from './jobs/queue';
import { ProcessingService } from './modules/processing/processing.service';
import { executeWebhookDelivery } from './modules/webhooks/webhooks.dispatcher';

function getRedisConnection() {
  const url = new URL(env.REDIS_URL);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    password: url.password || undefined,
    maxRetriesPerRequest: null,
  };
}

async function startWorkers(): Promise<void> {
  const processingService = new ProcessingService();
  const connection = getRedisConnection();

  const docWorker = new Worker<DocumentJobPayload>(
    DOCUMENT_QUEUE_NAME,
    async (job) => {
      logger.info('Executing document processing job', {
        queueJobId: job.id,
        processingJobId: job.data.processingJobId,
      });
      await processingService.executeProcessingJob(job.data.processingJobId);
    },
    { connection, concurrency: 3 },
  );

  const webhookWorker = new Worker<WebhookJobPayload>(
    WEBHOOK_QUEUE_NAME,
    async (job) => {
      logger.info('Executing webhook delivery', {
        webhookDeliveryId: job.data.webhookDeliveryId,
      });
      await executeWebhookDelivery(job.data.webhookDeliveryId);
    },
    { connection, concurrency: 5 },
  );

  docWorker.on('error', (err) => {
    logger.warn('Document worker Redis connection error', { error: err.message });
  });

  webhookWorker.on('error', (err) => {
    logger.warn('Webhook worker Redis connection error', { error: err.message });
  });

  docWorker.on('failed', (job, err) => {
    logger.error('Document worker job failed', {
      jobId: job?.id,
      error: err.message,
    });
  });

  webhookWorker.on('failed', (job, err) => {
    logger.error('Webhook worker job failed', {
      jobId: job?.id,
      error: err.message,
    });
  });

  logger.info('DocuMind BullMQ workers started');

  const shutdown = async (signal: string) => {
    logger.info(`Worker received ${signal}, closing`);
    await Promise.all([docWorker.close(), webhookWorker.close()]);
    await closeRedisClient();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

void startWorkers();
