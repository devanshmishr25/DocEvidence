import type { NextFunction, Request, Response } from 'express';
import { TooManyRequestsError } from '../common/errors';
import { getRedisClient } from '../config/redis';

interface MemoryBucket {
  count: number;
  resetAt: number;
}

const memoryBuckets = new Map<string, MemoryBucket>();

export function createRateLimiter(options: {
  keyPrefix: string;
  windowSeconds: number;
  maxRequests: number;
}) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const identifier = req.auth?.apiKeyId ?? req.auth?.userId ?? req.ip ?? 'anonymous';
    const key = `rl:${options.keyPrefix}:${identifier}`;

    try {
      const redis = getRedisClient();
      if (redis.status === 'ready') {
        const count = await redis.incr(key);
        if (count === 1) {
          await redis.expire(key, options.windowSeconds);
        }
        res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
        res.setHeader('X-RateLimit-Remaining', String(Math.max(0, options.maxRequests - count)));
        if (count > options.maxRequests) {
          next(new TooManyRequestsError('Too many requests, please try again shortly.'));
          return;
        }
        next();
        return;
      }
    } catch {
      // Fall back to process-local limiter when Redis is unavailable
    }

    const now = Date.now();
    const existing = memoryBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      memoryBuckets.set(key, {
        count: 1,
        resetAt: now + options.windowSeconds * 1000,
      });
      res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(options.maxRequests - 1));
      next();
      return;
    }

    existing.count += 1;
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader(
      'X-RateLimit-Remaining',
      String(Math.max(0, options.maxRequests - existing.count)),
    );
    if (existing.count > options.maxRequests) {
      next(new TooManyRequestsError('Too many requests, please try again shortly.'));
      return;
    }
    next();
  };
}
