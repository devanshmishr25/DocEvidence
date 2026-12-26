import IORedis from 'ioredis';
import { env } from './env';
import { logger } from './logger';

let sharedRedis: IORedis | null = null;

export function createRedisConnection(): IORedis {
  const client = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    lazyConnect: true,
    enableOfflineQueue: false,
    retryStrategy: (times) => Math.min(times * 1000, 15000),
  });

  client.on('error', (err) => {
    logger.warn('Redis connection error', { error: err.message });
  });

  return client;
}

export function getRedisClient(): IORedis {
  if (!sharedRedis) {
    sharedRedis = createRedisConnection();
  }
  return sharedRedis;
}

export async function closeRedisClient(): Promise<void> {
  if (sharedRedis) {
    await sharedRedis.quit().catch(() => {
      sharedRedis?.disconnect();
    });
    sharedRedis = null;
  }
}
