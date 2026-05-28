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
 * RedisCacheService - Handles Redis connection, caching, and rate limiting.
 * When REDIS_ENABLED=false, all operations gracefully return defaults.
 */
@Injectable()
export class RedisCacheService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisCacheService.name);
  private client: Redis | null = null;
  private subscriber: Redis | null = null;
  private publisher: Redis | null = null;
  private isEnabled: boolean = true;
  private isConnected: boolean = false;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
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
          return null;
        }
        return Math.min(times * 50, 2000);
      },
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    };

    try {
      this.client = new Redis(redisConfig);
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
    // During Jest teardown a worker may have already torn down the socket,
    // or the initial connect may have failed (isEnabled=false but the
    // Redis instance was still created). In both cases `.quit()` will
    // throw "Connection is closed." Guard each client independently so
    // one bad socket doesn't block cleanup of the others.
    const closeQuietly = async (name: string, client: Redis | null) => {
      if (!client) return;
      try {
        // status values: "wait" | "reconnecting" | "connecting" | "connect" | "ready" | "close" | "end"
        if (client.status === 'end' || client.status === 'close') return;
        await client.quit();
      } catch (err) {
        this.logger.debug?.(
          `Redis ${name} quit failed (already closed?): ${(err as Error).message}`,
        );
      }
    };

    await Promise.all([
      closeQuietly('client', this.client),
      closeQuietly('subscriber', this.subscriber),
      closeQuietly('publisher', this.publisher),
    ]);
    this.logger.log('Redis connections closed');
  }

  isAvailable(): boolean {
    return this.isEnabled && this.isConnected && this.client !== null;
  }
  getClient(): Redis | null {
    return this.client;
  }
  getSubscriber(): Redis | null {
    return this.subscriber;
  }
  getPublisher(): Redis | null {
    return this.publisher;
  }
}
