import { Injectable } from '@nestjs/common';
import { RedisCacheService } from './redis-cache.service';

/**
 * RedisCacheOpsService - Leaf data operations over the Redis client owned by
 * RedisCacheService (key-value caching, rate-limiting counters, health/info
 * probes). Connection lifecycle and client ownership stay in RedisCacheService;
 * this service borrows the client via getClient() and gracefully no-ops when
 * Redis is unavailable.
 */
@Injectable()
export class RedisCacheOpsService {
  constructor(private readonly cache: RedisCacheService) {}

  // ==================== Caching Methods ====================
  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    const client = this.cache.getClient();
    if (!client) return;
    const serialized = JSON.stringify(value);
    if (ttlSeconds) {
      await client.setex(key, ttlSeconds, serialized);
    } else {
      await client.set(key, serialized);
    }
  }

  async get<T>(key: string): Promise<T | null> {
    const client = this.cache.getClient();
    if (!client) return null;
    const value = await client.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return value as T;
    }
  }

  async del(key: string): Promise<void> {
    const client = this.cache.getClient();
    if (!client) return;
    await client.del(key);
  }

  async delPattern(pattern: string): Promise<void> {
    const client = this.cache.getClient();
    if (!client) return;
    const keys = await client.keys(pattern);
    if (keys.length > 0) await client.del(...keys);
  }

  async exists(key: string): Promise<boolean> {
    const client = this.cache.getClient();
    if (!client) return false;
    return (await client.exists(key)) === 1;
  }

  async expire(key: string, seconds: number): Promise<void> {
    const client = this.cache.getClient();
    if (!client) return;
    await client.expire(key, seconds);
  }
  async ttl(key: string): Promise<number> {
    const client = this.cache.getClient();
    if (!client) return -1;
    return await client.ttl(key);
  }

  // ==================== Rate Limiting ====================
  async incrementRateLimit(
    key: string,
    windowSeconds: number,
  ): Promise<number> {
    const client = this.cache.getClient();
    if (!client) return 1;
    const current = await client.incr(key);
    if (current === 1) await client.expire(key, windowSeconds);
    return current;
  }

  async checkRateLimit(
    identifier: string,
    maxRequests: number,
    windowSeconds: number,
  ): Promise<{ allowed: boolean; current: number; remaining: number }> {
    const key = `ratelimit:${identifier}`;
    const current = await this.incrementRateLimit(key, windowSeconds);
    return {
      allowed: current <= maxRequests,
      current,
      remaining: Math.max(0, maxRequests - current),
    };
  }

  // ==================== Health Check ====================
  async healthCheck(): Promise<boolean> {
    const client = this.cache.getClient();
    if (!client) return false;
    try {
      return (await client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async getInfo(): Promise<string> {
    const client = this.cache.getClient();
    if (!client) return 'Redis disabled';
    return await client.info();
  }
}
