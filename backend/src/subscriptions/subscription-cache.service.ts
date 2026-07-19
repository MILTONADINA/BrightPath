import { Injectable } from '@nestjs/common';
import { CacheService } from '../cache/cache.service';

/**
 * Single place that clears the SubscriptionGuard's per-tenant status cache
 * (`sub:status:${tenantId}`, 60s TTL). Interactive status mutations
 * (admin suspend/cancel, tenant upgrade/subscribe) MUST call this so the guard
 * never serves a stale status for up to a minute after the write. Depends only
 * on the @Global CacheService, so any module can provide it without cycles.
 */
@Injectable()
export class SubscriptionCacheService {
  constructor(private readonly cache: CacheService) {}

  async invalidateTenantCache(tenantId: string): Promise<void> {
    if (!tenantId) return;
    const cacheKey = `sub:status:${tenantId}`;
    if (this.cache.isAvailable()) {
      try {
        await this.cache.del(cacheKey);
      } catch {
        // Cache invalidation is best-effort; never block the write.
      }
    }
  }
}
