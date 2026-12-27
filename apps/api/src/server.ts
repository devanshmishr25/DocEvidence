import http from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { createApp } from './app';
import { env, getAllowedCorsOrigins } from './config/env';
import { logger } from './config/logger';
import { closeRedisClient, createRedisConnection } from './config/redis';
import { prisma } from './database/prisma';
import { closeQueues } from './jobs/queue';
import { attachSocketServer, REDIS_EVENT_CHANNEL } from './jobs/socket-emitter';
import { verifyAccessJwt } from './middleware/auth';
import { startWorkers, type WorkerHandle } from './worker';

async function startServer(): Promise<void> {
  const app = createApp();
  const server = http.createServer(app);
  const allowedOrigins = getAllowedCorsOrigins(env.FRONTEND_URL, env.CORS_ORIGINS);

  const io = new SocketIOServer(server, {
    cors: {
      origin: allowedOrigins.length <= 1 ? (allowedOrigins[0] ?? env.FRONTEND_URL) : allowedOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token as string | undefined;
      const orgId = socket.handshake.auth?.organizationId as string | undefined;
      if (!token || !orgId) {
        return next(new Error('Missing auth token or organizationId'));
      }
      const payload = verifyAccessJwt(token);
      const membership = await prisma.membership.findUnique({
        where: {
          organizationId_userId: { organizationId: orgId, userId: payload.sub },
        },
        select: { organizationId: true },
      });
      if (!membership) {
        return next(new Error('Forbidden organization socket subscription'));
      }
      socket.data.userId = payload.sub;
      socket.data.organizationId = orgId;
      return next();
    } catch {
      return next(new Error('Unauthorized socket connection'));
    }
  });

  io.on('connection', (socket) => {
    const orgId = socket.data.organizationId as string;
    void socket.join(`org:${orgId}`);
    logger.debug('Socket connected to org room', { orgId, socketId: socket.id });
  });

  attachSocketServer(io);

  // Subscribe to worker Redis pub/sub events only when workers run in a separate process
  const subRedis = env.RUN_EMBEDDED_WORKER ? null : createRedisConnection();
  if (subRedis) {
    try {
      await subRedis.connect();
      await subRedis.subscribe(REDIS_EVENT_CHANNEL);
      subRedis.on('message', (_channel, raw) => {
        try {
          const parsed = JSON.parse(raw) as {
            organizationId: string;
            event: string;
            payload: Record<string, unknown>;
          };
          io.to(`org:${parsed.organizationId}`).emit(parsed.event, parsed.payload);
        } catch {
          // ignore malformed message
        }
      });
    } catch (err) {
      logger.warn('Redis Socket.IO pub/sub bridge inactive', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  let embeddedWorkers: WorkerHandle | null = null;
  if (env.RUN_EMBEDDED_WORKER) {
    embeddedWorkers = await startWorkers();
    logger.info('Embedded BullMQ worker enabled inside API server process');
  }

  server.listen(env.API_PORT, '0.0.0.0', () => {
    logger.info(`DocuMind API listening on port ${env.API_PORT}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(async () => {
      if (embeddedWorkers) {
        await embeddedWorkers.close();
      }
      await closeQueues();
      if (subRedis) {
        await subRedis.quit().catch(() => subRedis.disconnect());
      }
      await closeRedisClient();
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

void startServer();
