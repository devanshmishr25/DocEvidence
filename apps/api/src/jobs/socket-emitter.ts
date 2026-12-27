import type { Server as SocketIOServer } from 'socket.io';
import { logger } from '../config/logger';
import { getRedisClient } from '../config/redis';

const REDIS_EVENT_CHANNEL = 'documind:org-events';

let ioServer: SocketIOServer | null = null;

export function attachSocketServer(io: SocketIOServer): void {
  ioServer = io;
}

export async function emitOrgEvent(
  organizationId: string,
  event: 'job:status' | 'document:updated',
  payload: Record<string, unknown>,
): Promise<void> {
  if (ioServer) {
    ioServer.to(`org:${organizationId}`).emit(event, payload);
    return;
  }

  // Publish over Redis when running in a standalone worker process so HTTP Socket.IO server receives updates
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      await redis.publish(
        REDIS_EVENT_CHANNEL,
        JSON.stringify({ organizationId, event, payload }),
      );
    }
  } catch (err) {
    logger.debug('Could not publish Socket.IO bridge event to Redis', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export { REDIS_EVENT_CHANNEL };
