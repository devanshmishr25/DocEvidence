import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { env, getAllowedCorsOrigins } from './config/env';
import { buildOpenApiDocument } from './config/openapi';
import { getRedisClient } from './config/redis';
import { getStorageProvider } from './config/storage';
import { prisma } from './database/prisma';
import { errorHandlerMiddleware } from './middleware/error-handler';
import { requestIdMiddleware } from './middleware/request-id';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { apiKeysRouter } from './modules/api-keys/api-keys.routes';
import { auditRouter } from './modules/audit/audit.routes';
import { authRouter } from './modules/auth/auth.routes';
import { documentsRouter } from './modules/documents/documents.routes';
import { extractionRouter } from './modules/extraction/extraction.routes';
import { organizationsRouter } from './modules/organizations/organizations.routes';
import { getAiServiceClient } from './modules/processing/ai-client';
import { jobsRouter } from './modules/processing/processing.routes';
import { reviewsRouter } from './modules/reviews/reviews.routes';
import { searchRouter } from './modules/search/search.routes';
import { webhooksRouter } from './modules/webhooks/webhooks.routes';

export function createApp(): Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(requestIdMiddleware);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  const allowedOrigins = getAllowedCorsOrigins(env.FRONTEND_URL, env.CORS_ORIGINS);
  app.use(
    cors({
      origin: allowedOrigins.length <= 1 ? (allowedOrigins[0] ?? env.FRONTEND_URL) : allowedOrigins,
      credentials: true,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/v1/health/live', (_req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/v1/health', async (_req, res) => {
    const withTimeout = async <T>(promise: Promise<T>, fallback: T, ms = 2500): Promise<T> => {
      try {
        return await Promise.race([
          promise,
          new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
        ]);
      } catch {
        return fallback;
      }
    };

    const checkDb = async () => {
      await prisma.$queryRaw`SELECT 1`;
      return true;
    };

    const checkRedis = async () => {
      const redis = getRedisClient();
      if (redis.status === 'wait') {
        await redis.connect();
      }
      return (await redis.ping()) === 'PONG';
    };

    const [dbOk, redisOk, storageOk, aiHealth] = await Promise.all([
      withTimeout(checkDb(), false),
      withTimeout(checkRedis(), false),
      withTimeout(getStorageProvider().healthCheck(), false),
      withTimeout(getAiServiceClient().healthCheck(), { ok: false }),
    ]);

    const status = dbOk && redisOk && storageOk ? 'ok' : 'degraded';
    res.status(status === 'ok' ? 200 : 503).json({
      status,
      timestamp: new Date().toISOString(),
      dependencies: {
        postgres: dbOk ? 'up' : 'down',
        redis: redisOk ? 'up' : 'down',
        minio: storageOk ? 'up' : 'down',
        aiService: aiHealth.ok ? 'up' : 'down',
      },
    });
  });

  app.get('/api/v1/openapi.json', (_req, res) => {
    res.json(buildOpenApiDocument('/api/v1'));
  });

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/organizations', organizationsRouter);
  app.use('/api/v1/documents', documentsRouter);
  app.use('/api/v1/jobs', jobsRouter);
  app.use('/api/v1', extractionRouter);
  app.use('/api/v1', reviewsRouter);
  app.use('/api/v1/analytics', analyticsRouter);
  app.use('/api/v1/search', searchRouter);
  app.use('/api/v1/api-keys', apiKeysRouter);
  app.use('/api/v1/webhooks', webhooksRouter);
  app.use('/api/v1/audit-logs', auditRouter);

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Requested endpoint does not exist',
      },
    });
  });

  app.use(errorHandlerMiddleware);

  return app;
}
