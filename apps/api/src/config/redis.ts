import IORedis from 'ioredis';
import { env } from './env';
import { logger } from './logger';

let sharedRedis: IORedis | null = null;

export function getBullMqConnectionOptions(redisUrl = env.REDIS_URL) {
  const url = new URL(redisUrl);
  return {
    host: url.hostname,
    port: Number(url.port || 6379),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    tls: url.protocol === 'rediss:' ? {} : undefined,
    enableReadyCheck: false,
    maxRetriesPerRequest: null,
  };
}

export function createRedisConnection(): IORedis {
  const client = new IORedis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
    enableOfflineQueue: false,
    tls: env.REDIS_URL.startsWith('rediss://') ? {} : undefined,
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
