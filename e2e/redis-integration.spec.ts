import { test, expect } from '@playwright/test';
import Redis from 'ioredis';

/**
 * Redis Integration E2E Tests
 * Tests Redis caching, sessions, and rate limiting
 * 
 * REQUIRES: Redis running on localhost:6379 (via docker compose up -d redis)
 * Tests will FAIL if Redis is not available - this is intentional!
 * Run: docker compose up -d redis BEFORE running tests
 */

test.describe('Redis Integration', () => {
  let redis: Redis | null = null;
  let redisAvailable = false;

  test.beforeAll(async () => {
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
      password: process.env.REDIS_PASSWORD || 'dev_redis_password',
      connectTimeout: 5000,
      retryStrategy: (times) => {
        if (times > 3) return null;
        return Math.min(times * 500, 2000);
      },
      lazyConnect: true,
    });
    
    try {
      await redis.connect();
      const pong = await redis.ping();
      if (pong === 'PONG') {
        redisAvailable = true;
      } else {
        await redis.quit().catch(() => {});
        redis = null;
      }
    } catch (error) {
      if (redis) {
        await redis.quit().catch(() => {});
      }
      redis = null;
      redisAvailable = false;
    }
  });

  test.afterAll(async () => {
    if (redis) {
      await redis.quit().catch(() => {});
    }
  });

  test('should connect to Redis', async () => {
    // Strict check - Redis must be available
    expect(redisAvailable).toBe(true);
    expect(redis).not.toBeNull();
    
    if (redis) {
      const pong = await redis.ping();
      // Strict check - ping must return PONG
      expect(pong).toBe('PONG');
    }
  });

  test('should set and get values from Redis', async () => {
    // Strict check - Redis must be available
    expect(redisAvailable).toBe(true);
    expect(redis).not.toBeNull();
    
    if (redis) {
      await redis.set('test:key', 'test:value');
      const value = await redis.get('test:key');
      
      // Strict check - value must match
      expect(value).toBe('test:value');
      
      await redis.del('test:key');
    }
  });
});
