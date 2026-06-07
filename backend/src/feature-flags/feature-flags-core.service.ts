import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Cached flag entry with TTL tracking.
 */
export interface CachedFlag {
  enabled: boolean;
  fetchedAt: number;
}

/**
 * Feature Flags Core Service — read methods + cache management.
 * Handles isEnabled checks, getAllFlags, and in-memory cache with 60 s TTL.
 */
@Injectable()
export class FeatureFlagsCoreService {
  private readonly logger = new Logger(FeatureFlagsCoreService.name);

  /** Cache key format: `${tenantId}:${featureKey}` or `global:${featureKey}` */
  readonly cache = new Map<string, CachedFlag>();

  /** Cache TTL in milliseconds. */
  static readonly CACHE_TTL_MS = 60_000;

  /** Maximum cache entries before eviction. */
  static readonly MAX_CACHE_SIZE = 10_000;

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Check if a feature is enabled for a specific tenant.
   * Checks tenant override first, falls back to global default.
   */
  async isEnabled(featureKey: string, tenantId?: string): Promise<boolean> {
    const cacheKey = tenantId
      ? `${tenantId}:${featureKey}`
      : `global:${featureKey}`;
    const cached = this.getCached(cacheKey);
    if (cached !== null) return cached;

    let enabled = false;

    if (tenantId) {
      const override = await this.findTenantOverride(tenantId, featureKey);
      if (override !== null) {
        enabled = override;
        this.setCache(cacheKey, enabled);
        return enabled;
      }
    }

    const flag = await this.findFlagByKey(featureKey);
    enabled = flag?.default_enabled ?? flag?.is_enabled ?? false;
    this.setCache(cacheKey, enabled);
    return enabled;
  }

  /**
   * Get all flags with tenant-specific overrides applied.
   */
  async getAllFlags(tenantId?: string): Promise<
    Array<{
      key: string;
      name: string;
      description: string | null;
      default_enabled: boolean;
      enabled: boolean;
      has_override: boolean;
    }>
  > {
    const flags = await this.prisma.$queryRaw<
      Array<{
        key: string;
        name: string;
        description: string | null;
        is_enabled: boolean;
        default_enabled: boolean;
      }>
    >`SELECT key, name, description, is_enabled, default_enabled FROM feature_flags ORDER BY key`;

    if (!tenantId) {
      return flags.map((f) => ({
        key: f.key,
        name: f.name,
        description: f.description,
        default_enabled: f.default_enabled ?? f.is_enabled,
        enabled: f.default_enabled ?? f.is_enabled,
        has_override: false,
      }));
    }

    const overrides = await this.prisma.$queryRaw<
      Array<{ feature_key: string; enabled: boolean }>
    >`SELECT feature_key, is_enabled AS enabled FROM tenant_feature_overrides WHERE tenant_id = ${tenantId}::uuid`;

    const overrideMap = new Map(
      overrides.map((o) => [o.feature_key, o.enabled]),
    );

    return flags.map((f) => {
      const defaultVal = f.default_enabled ?? f.is_enabled;
      const override = overrideMap.get(f.key);
      return {
        key: f.key,
        name: f.name,
        description: f.description,
        default_enabled: defaultVal,
        enabled: override !== undefined ? override : defaultVal,
        has_override: override !== undefined,
      };
    });
  }

  async findFlagByKey(key: string) {
    const results = await this.prisma.$queryRaw<
      Array<{
        id: string;
        key: string;
        name: string;
        description: string | null;
        is_enabled: boolean;
        default_enabled: boolean;
        created_at: Date;
        updated_at: Date;
      }>
    >`SELECT * FROM feature_flags WHERE key = ${key} LIMIT 1`;
    return results[0] ?? null;
  }

  async findTenantOverride(
    tenantId: string,
    featureKey: string,
  ): Promise<boolean | null> {
    const results = await this.prisma.$queryRaw<
      Array<{ enabled: boolean }>
    >`SELECT is_enabled AS enabled FROM tenant_feature_overrides WHERE tenant_id = ${tenantId}::uuid AND feature_key = ${featureKey} LIMIT 1`;
    return results[0]?.enabled ?? null;
  }

  // =========================================================================
  // Cache management (in-memory, 60 s TTL)
  // =========================================================================

  getCached(key: string): boolean | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.fetchedAt > FeatureFlagsCoreService.CACHE_TTL_MS) {
      this.cache.delete(key);
      return null;
    }

    return entry.enabled;
  }

  setCache(key: string, enabled: boolean): void {
    if (this.cache.size >= FeatureFlagsCoreService.MAX_CACHE_SIZE) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) this.cache.delete(firstKey);
    }
    this.cache.set(key, { enabled, fetchedAt: Date.now() });
  }

  invalidateCacheForKey(featureKey: string): void {
    for (const key of this.cache.keys()) {
      if (key.endsWith(`:${featureKey}`)) {
        this.cache.delete(key);
      }
    }
  }

  invalidateCacheForTenant(tenantId: string, featureKey: string): void {
    this.cache.delete(`${tenantId}:${featureKey}`);
    this.cache.delete(`global:${featureKey}`);
  }

  clearCache(): void {
    this.cache.clear();
  }
}
