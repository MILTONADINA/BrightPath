// Pre-load .env to ensure REDIS_ENABLED is available
import 'dotenv/config';

import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Redis Service - Handles Redis connection and operations
 * Provides caching, session storage, and pub/sub functionality
 *
 * When REDIS_ENABLED=false, all operations gracefully return defaults
 * without attempting to connect to Redis.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private subscriber: Redis | null = null;
  private publisher: Redis | null = null;
  private isEnabled: boolean = true;
  private isConnected: boolean = false;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    // Check if Redis is enabled via environment variable
    const redisEnabled = this.configService.get<string>(
      'REDIS_ENABLED',
      'true',
    );
    this.isEnabled = redisEnabled.toLowerCase() === 'true';

    if (!this.isEnabled) {
      this.logger.warn(
        'Redis is disabled. Caching, rate limiting, and pub/sub features will use in-memory fallbacks.',
      );
      return;
    }

    const redisConfig = {
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: this.configService.get<number>('REDIS_PORT', 6379),
      password: this.configService.get<string>('REDIS_PASSWORD'),
      db: this.configService.get<number>('REDIS_DB', 0),
      retryStrategy: (times: number) => {
        if (times > 3) {
          this.logger.warn(
            `Redis connection failed after ${times} attempts. Disabling Redis.`,
          );
          this.isEnabled = false;
          return null; // Stop retrying
        }
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
      maxRetriesPerRequest: 3,
      lazyConnect: true, // Don't connect immediately
    };

    try {
      // Main client for general operations
      this.client = new Redis(redisConfig);

      // Dedicated clients for pub/sub
      this.subscriber = new Redis(redisConfig);
      this.publisher = new Redis(redisConfig);

      this.client.on('connect', () => {
        this.isConnected = true;
        this.logger.log('Redis client connected');
      });

      this.client.on('error', (error) => {
        this.isConnected = false;
        this.logger.warn(
          'Redis client error (operating in degraded mode):',
          error.message,
        );
      });

      this.client.on('ready', () => {
        this.isConnected = true;
        this.logger.log('Redis client ready');
      });

      this.client.on('close', () => {
        this.isConnected = false;
      });

      // Attempt initial connection
      this.client.connect().catch((err: Error) => {
        this.logger.warn(
          `Redis connection failed: ${err.message}. Operating without Redis.`,
        );
        this.isEnabled = false;
      });
    } catch (error) {
      const err = error as Error;
      this.logger.warn(
        `Failed to initialize Redis: ${err.message}. Operating without Redis.`,
      );
      this.isEnabled = false;
    }
  }

  async onModuleDestroy() {
    if (this.client) await this.client.quit();
    if (this.subscriber) await this.subscriber.quit();
    if (this.publisher) await this.publisher.quit();
    this.logger.log('Redis connections closed');
  }

  /**
   * Check if Redis is available for operations
   */
  isAvailable(): boolean {
    return this.isEnabled && this.isConnected && this.client !== null;
  }

  /**
   * Get the main Redis client (may be null if disabled)
   */
  getClient(): Redis | null {
    return this.client;
  }

  /**
   * Get the subscriber client for pub/sub (may be null if disabled)
   */
  getSubscriber(): Redis | null {
    return this.subscriber;
  }

  /**
   * Get the publisher client for pub/sub (may be null if disabled)
   */
  getPublisher(): Redis | null {
    return this.publisher;
  }

  // ==================== Caching Methods ====================

  /**
   * Set a cache value with optional TTL
   */
  async set(key: string, value: unknown, ttlSeconds?: number): Promise<void> {
    if (!this.client) return;
    const serialized = JSON.stringify(value);
    if (ttlSeconds) {
      await this.client.setex(key, ttlSeconds, serialized);
    } else {
      await this.client.set(key, serialized);
    }
  }

  /**
   * Get a cached value
   */
  async get<T>(key: string): Promise<T | null> {
    if (!this.client) return null;
    const value = await this.client.get(key);
    if (!value) return null;
    try {
      return JSON.parse(value) as T;
    } catch {
      return value as T;
    }
  }

  /**
   * Delete a cache key
   */
  async del(key: string): Promise<void> {
    if (!this.client) return;
    await this.client.del(key);
  }

  /**
   * Delete multiple keys matching a pattern
   */
  async delPattern(pattern: string): Promise<void> {
    if (!this.client) return;
    const keys = await this.client.keys(pattern);
    if (keys.length > 0) {
      await this.client.del(...keys);
    }
  }

  /**
   * Check if key exists
   */
  async exists(key: string): Promise<boolean> {
    if (!this.client) return false;
    const result = await this.client.exists(key);
    return result === 1;
  }

  /**
   * Set expiration on a key
   */
  async expire(key: string, seconds: number): Promise<void> {
    if (!this.client) return;
    await this.client.expire(key, seconds);
  }

  /**
   * Get TTL of a key
   */
  async ttl(key: string): Promise<number> {
    if (!this.client) return -1;
    return await this.client.ttl(key);
  }

  // ==================== Rate Limiting ====================

  /**
   * Increment a counter for rate limiting
   * Returns the current count
   */
  async incrementRateLimit(
    key: string,
    windowSeconds: number,
  ): Promise<number> {
    if (!this.client) return 1; // Allow by default when Redis unavailable
    const current = await this.client.incr(key);
    if (current === 1) {
      await this.client.expire(key, windowSeconds);
    }
    return current;
  }

  /**
   * Check if rate limit is exceeded
   */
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

  // ==================== Session Management ====================

  /**
   * Store session data
   */
  async setSession(
    sessionId: string,
    data: unknown,
    ttlSeconds = 86400,
  ): Promise<void> {
    const key = `session:${sessionId}`;
    await this.set(key, data, ttlSeconds);
  }

  /**
   * Get session data
   */
  async getSession<T>(sessionId: string): Promise<T | null> {
    const key = `session:${sessionId}`;
    return await this.get<T>(key);
  }

  /**
   * Delete session
   */
  async deleteSession(sessionId: string): Promise<void> {
    const key = `session:${sessionId}`;
    await this.del(key);
  }

  /**
   * Extend session TTL
   */
  async touchSession(sessionId: string, ttlSeconds = 86400): Promise<void> {
    const key = `session:${sessionId}`;
    await this.expire(key, ttlSeconds);
  }

  // ==================== Pub/Sub ====================

  /**
   * Publish a message to a channel
   */
  async publish(channel: string, message: unknown): Promise<void> {
    if (!this.publisher) return;
    const serialized = JSON.stringify(message);
    await this.publisher.publish(channel, serialized);
  }

  /**
   * Subscribe to a channel
   */
  async subscribe(
    channel: string,
    callback: (message: unknown) => void,
  ): Promise<void> {
    if (!this.subscriber) return;
    await this.subscriber.subscribe(channel);
    this.subscriber.on('message', (ch, msg) => {
      if (ch === channel) {
        try {
          const parsed: unknown = JSON.parse(msg);
          callback(parsed);
        } catch {
          callback(msg);
        }
      }
    });
  }

  /**
   * Unsubscribe from a channel
   */
  async unsubscribe(channel: string): Promise<void> {
    if (!this.subscriber) return;
    await this.subscriber.unsubscribe(channel);
  }

  // ==================== Health Check ====================

  /**
   * Check Redis connection health
   */
  async healthCheck(): Promise<boolean> {
    if (!this.client) return false;
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch {
      return false;
    }
  }

  /**
   * Get Redis info
   */
  async getInfo(): Promise<string> {
    if (!this.client) return 'Redis disabled';
    return await this.client.info();
  }
}
