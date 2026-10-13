import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { CacheService } from './cache.service';
import { RateLimitService } from './rate-limit.service';
import { DataCleanupService } from './data-cleanup.service';

/**
 * CacheModule (Global) — provides the in-process CacheService and the
 * Postgres-native RateLimitService (Render→Vercel Phase 3). Global so any
 * consumer can inject these without importing the module, mirroring how the
 * former Redis caching facade was reachable platform-wide.
 */
@Global()
@Module({
  imports: [PrismaModule],
  providers: [CacheService, RateLimitService, DataCleanupService],
  exports: [CacheService, RateLimitService, DataCleanupService],
})
export class CacheModule {}
