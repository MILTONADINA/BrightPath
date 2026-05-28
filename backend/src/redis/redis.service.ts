// Pre-load .env to ensure REDIS_ENABLED is available
import 'dotenv/config';

import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { RedisCacheService } from './redis-cache.service';
import { RedisCacheOpsService } from './redis-cache-ops.service';
import { RedisSessionService } from './redis-session.service';

/**
 * RedisService - Facade delegating to RedisCacheService, RedisCacheOpsService
 * and RedisSessionService. Maintained for backwards compatibility with all
 * existing consumers.
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  constructor(
    private readonly cache: RedisCacheService,
    private readonly ops: RedisCacheOpsService,
    private readonly session: RedisSessionService,
  ) {}

  onModuleInit() {
    if (this.cache?.onModuleInit) this.cache.onModuleInit();
  }
  async onModuleDestroy() {
    if (this.cache?.onModuleDestroy) await this.cache.onModuleDestroy();
  }

  // ── Connection helpers ──
  isAvailable(): boolean {
    return this.cache.isAvailable();
  }
  getClient() {
    return this.cache.getClient();
  }
  getSubscriber() {
    return this.cache.getSubscriber();
  }
  getPublisher() {
    return this.cache.getPublisher();
  }

  // ── Caching ──
  set(key: string, value: unknown, ttlSeconds?: number) {
    return this.ops.set(key, value, ttlSeconds);
  }
  get<T>(key: string) {
    return this.ops.get<T>(key);
  }
  del(key: string) {
    return this.ops.del(key);
  }
  delPattern(pattern: string) {
    return this.ops.delPattern(pattern);
  }
  exists(key: string) {
    return this.ops.exists(key);
  }
  expire(key: string, seconds: number) {
    return this.ops.expire(key, seconds);
  }
  ttl(key: string) {
    return this.ops.ttl(key);
  }

  // ── Rate limiting ──
  incrementRateLimit(key: string, windowSeconds: number) {
    return this.ops.incrementRateLimit(key, windowSeconds);
  }
  checkRateLimit(
    identifier: string,
    maxRequests: number,
    windowSeconds: number,
  ) {
    return this.ops.checkRateLimit(identifier, maxRequests, windowSeconds);
  }

  // ── Session ──
  setSession(sessionId: string, data: unknown, ttlSeconds?: number) {
    return this.session.setSession(sessionId, data, ttlSeconds);
  }
  getSession<T>(sessionId: string) {
    return this.session.getSession<T>(sessionId);
  }
  deleteSession(sessionId: string) {
    return this.session.deleteSession(sessionId);
  }
  touchSession(sessionId: string, ttlSeconds?: number) {
    return this.session.touchSession(sessionId, ttlSeconds);
  }

  // ── Pub/Sub ──
  publish(channel: string, message: unknown) {
    return this.session.publish(channel, message);
  }
  subscribe(channel: string, callback: (message: unknown) => void) {
    return this.session.subscribe(channel, callback);
  }
  unsubscribe(channel: string) {
    return this.session.unsubscribe(channel);
  }

  // ── Health ──
  healthCheck() {
    return this.ops.healthCheck();
  }
  getInfo() {
    return this.ops.getInfo();
  }
}
