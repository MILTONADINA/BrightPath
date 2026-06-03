import { Injectable } from '@nestjs/common';
import { FeatureFlagsCoreService } from './feature-flags-core.service';
import { FeatureFlagsAdminService } from './feature-flags-admin.service';
import { CreateFeatureFlagDto, UpdateFeatureFlagDto } from './dto';

/**
 * Feature Flags Service — thin facade delegating to core (reads/cache)
 * and admin (writes/management) sub-services.
 */
@Injectable()
export class FeatureFlagsService {
  /** Forwarded for spec compatibility */
  static readonly CACHE_TTL_MS = FeatureFlagsCoreService.CACHE_TTL_MS;
  static readonly MAX_CACHE_SIZE = FeatureFlagsCoreService.MAX_CACHE_SIZE;

  constructor(
    private readonly core: FeatureFlagsCoreService,
    private readonly admin: FeatureFlagsAdminService,
  ) {}

  // ── Read methods ──────────────────────────────────────────────────────────

  isEnabled(featureKey: string, tenantId?: string) {
    return this.core.isEnabled(featureKey, tenantId);
  }

  getAllFlags(tenantId?: string) {
    return this.core.getAllFlags(tenantId);
  }

  // ── Global flag management ────────────────────────────────────────────────

  createFlag(dto: CreateFeatureFlagDto) {
    return this.admin.createFlag(dto);
  }

  setFlag(featureKey: string, dto: UpdateFeatureFlagDto) {
    return this.admin.setFlag(featureKey, dto);
  }

  // ── Tenant override management ────────────────────────────────────────────

  setTenantOverride(tenantId: string, featureKey: string, enabled: boolean) {
    return this.admin.setTenantOverride(tenantId, featureKey, enabled);
  }

  removeOverride(tenantId: string, featureKey: string) {
    return this.admin.removeOverride(tenantId, featureKey);
  }

  // ── Cache management (exposed for testing and backward compatibility) ──────

  clearCache() {
    return this.core.clearCache();
  }

  // Proxy cache internals for spec compatibility
  get cache() {
    return this.core.cache;
  }

  getCached(key: string) {
    return this.core.getCached(key);
  }

  setCache(key: string, enabled: boolean) {
    return this.core.setCache(key, enabled);
  }

  invalidateCacheForKey(featureKey: string) {
    return this.core.invalidateCacheForKey(featureKey);
  }

  invalidateCacheForTenant(tenantId: string, featureKey: string) {
    return this.core.invalidateCacheForTenant(tenantId, featureKey);
  }
}
