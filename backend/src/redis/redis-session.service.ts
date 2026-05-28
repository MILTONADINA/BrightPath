import { Injectable } from '@nestjs/common';
import { RedisCacheService } from './redis-cache.service';
import { RedisCacheOpsService } from './redis-cache-ops.service';

/**
 * RedisSessionService - Session management and pub/sub operations.
 * Delegates cache ops to RedisCacheOpsService and reads the pub/sub clients
 * from the connection owner RedisCacheService.
 */
@Injectable()
export class RedisSessionService {
  constructor(
    private cache: RedisCacheService,
    private ops: RedisCacheOpsService,
  ) {}

  // ==================== Session Management ====================
  async setSession(
    sessionId: string,
    data: unknown,
    ttlSeconds = 86400,
  ): Promise<void> {
    await this.ops.set(`session:${sessionId}`, data, ttlSeconds);
  }

  async getSession<T>(sessionId: string): Promise<T | null> {
    return await this.ops.get<T>(`session:${sessionId}`);
  }

  async deleteSession(sessionId: string): Promise<void> {
    await this.ops.del(`session:${sessionId}`);
  }

  async touchSession(sessionId: string, ttlSeconds = 86400): Promise<void> {
    await this.ops.expire(`session:${sessionId}`, ttlSeconds);
  }

  // ==================== Pub/Sub ====================
  async publish(channel: string, message: unknown): Promise<void> {
    const publisher = this.cache.getPublisher();
    if (!publisher) return;
    await publisher.publish(channel, JSON.stringify(message));
  }

  async subscribe(
    channel: string,
    callback: (message: unknown) => void,
  ): Promise<void> {
    const subscriber = this.cache.getSubscriber();
    if (!subscriber) return;
    await subscriber.subscribe(channel);
    subscriber.on('message', (ch, msg) => {
      if (ch === channel) {
        try {
          callback(JSON.parse(msg));
        } catch {
          callback(msg);
        }
      }
    });
  }

  async unsubscribe(channel: string): Promise<void> {
    const subscriber = this.cache.getSubscriber();
    if (!subscriber) return;
    await subscriber.unsubscribe(channel);
  }
}
