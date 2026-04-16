import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';
import { RedisCacheService } from './redis-cache.service';
import { RedisSessionService } from './redis-session.service';
import { ConfigModule } from '@nestjs/config';

/**
 * Redis Module - Global module for Redis integration
 * Provides caching, session storage, and queue backend
 */
@Global()
@Module({
  imports: [ConfigModule],
  providers: [RedisService, RedisCacheService, RedisSessionService],
  exports: [RedisService],
})
export class RedisModule {}
