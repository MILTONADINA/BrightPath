import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFeatureFlagDto, UpdateFeatureFlagDto } from './dto';

/**
 * Cached flag entry with TTL tracking.
 */
interface CachedFlag {
  enabled: boolean;
  fetchedAt: number;
}

/**
 * Feature Flags Service — SG-10
 *
 * Simple, self-hosted feature flag system with:
 * - Global defaults (feature_flags table)
 * - Per-tenant overrides (tenant_feature_overrides table)
 * - In-memory cache with 60 s TTL
 */
@Injectable()
export class FeatureFlagsService {
  private readonly logger = new Logger(FeatureFlagsService.name);

  /** Cache key format: `${tenantId}:${featureKey}` or `global:${featureKey}` */
  private readonly cache = new Map<string, CachedFlag>();

  /** Cache TTL in milliseconds. */
  private static readonly CACHE_TTL_MS = 60_000;

  /** Maximum cache entries before eviction. */
  private static readonly MAX_CACHE_SIZE = 10_000;

  constructor(private readonly prisma: PrismaService) {}

  // =========================================================================
  // Core read methods
  // =========================================================================

  /**
   * Check if a feature is enabled for a specific tenant.
   * Checks tenant override first, falls back to global default.
   */
  async isEnabled(featureKey: string, tenantId?: string): Promise<boolean> {
    // Check cache first
    const cacheKey = tenantId ? `${tenantId}:${featureKey}` : `global:${featureKey}`;
    const cached = this.getCached(cacheKey);
    if (cached !== null) return cached;

    let enabled = false;

    if (tenantId) {
      // Check tenant override
      const override = await this.findTenantOverride(tenantId, featureKey);
      if (override !== null) {
        enabled = override;
        this.setCache(cacheKey, enabled);
        return enabled;
      }
    }

    // Fall back to global default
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

    // Fetch all overrides for this tenant in one query
    const overrides = await this.prisma.$queryRaw<
      Array<{ feature_key: string; enabled: boolean }>
    >`SELECT feature_key, enabled FROM tenant_feature_overrides WHERE tenant_id = ${tenantId}::uuid`;

    const overrideMap = new Map(overrides.map((o) => [o.feature_key, o.enabled]));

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

  // =========================================================================
  // Global flag management (platform admin)
  // =========================================================================

  /**
   * Create a new feature flag.
   */
  async createFlag(dto: CreateFeatureFlagDto) {
    // Check for duplicate key
    const existing = await this.findFlagByKey(dto.key);
    if (existing) {
      throw new ConflictException(`Feature flag '${dto.key}' already exists`);
    }

    const defaultEnabled = dto.default_enabled ?? false;

    await this.prisma.$executeRaw`
      INSERT INTO feature_flags (key, name, description, is_enabled, default_enabled)
      VALUES (${dto.key}, ${dto.name}, ${dto.description ?? null}, ${defaultEnabled}, ${defaultEnabled})
    `;

    this.invalidateCacheForKey(dto.key);
    return this.findFlagByKey(dto.key);
  }

  /**
   * Update a global feature flag's default.
   */
  async setFlag(featureKey: string, dto: UpdateFeatureFlagDto) {
    const existing = await this.findFlagByKey(featureKey);
    if (!existing) {
      throw new NotFoundException(`Feature flag '${featureKey}' not found`);
    }

    const name = dto.name ?? existing.name;
    const description = dto.description ?? existing.description;
    const defaultEnabled = dto.default_enabled ?? existing.default_enabled ?? existing.is_enabled;

    await this.prisma.$executeRaw`
      UPDATE feature_flags
      SET name = ${name},
          description = ${description},
          is_enabled = ${defaultEnabled},
          default_enabled = ${defaultEnabled},
          updated_at = NOW()
      WHERE key = ${featureKey}
    `;

    this.invalidateCacheForKey(featureKey);
    return this.findFlagByKey(featureKey);
  }

  // =========================================================================
  // Tenant override management
  // =========================================================================

  /**
   * Set a per-tenant feature flag override.
   */
  async setTenantOverride(
    tenantId: string,
    featureKey: string,
    enabled: boolean,
  ) {
    // Verify the flag exists
    const flag = await this.findFlagByKey(featureKey);
    if (!flag) {
      throw new NotFoundException(`Feature flag '${featureKey}' not found`);
    }

    await this.prisma.$executeRaw`
      INSERT INTO tenant_feature_overrides (tenant_id, feature_key, enabled)
      VALUES (${tenantId}::uuid, ${featureKey}, ${enabled})
      ON CONFLICT (tenant_id, feature_key)
      DO UPDATE SET enabled = ${enabled}, updated_at = NOW()
    `;

    this.invalidateCacheForTenant(tenantId, featureKey);
    return { tenant_id: tenantId, feature_key: featureKey, enabled };
  }

  /**
   * Remove a per-tenant feature flag override (reverts to global default).
   */
  async removeOverride(tenantId: string, featureKey: string) {
    const result = await this.prisma.$executeRaw`
      DELETE FROM tenant_feature_overrides
      WHERE tenant_id = ${tenantId}::uuid AND feature_key = ${featureKey}
    `;

    if (result === 0) {
      throw new NotFoundException(
        `No override found for tenant '${tenantId}' and flag '${featureKey}'`,
      );
    }

    this.invalidateCacheForTenant(tenantId, featureKey);
    return { success: true };
  }

  // =========================================================================
  // Internal helpers
  // =========================================================================

  private async findFlagByKey(key: string) {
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

  private async findTenantOverride(
    tenantId: string,
    featureKey: string,
  ): Promise<boolean | null> {
    const results = await this.prisma.$queryRaw<
      Array<{ enabled: boolean }>
    >`SELECT enabled FROM tenant_feature_overrides WHERE tenant_id = ${tenantId}::uuid AND feature_key = ${featureKey} LIMIT 1`;
    return results[0]?.enabled ?? null;
  }

  // =========================================================================
  // Cache management (in-memory, 60 s TTL)
  // =========================================================================

  private getCached(key: string): boolean | null {
    const entry = this.cache.get(key);
    if (!entry) return null;

    if (Date.now() - entry.fetchedAt > FeatureFlagsService.CACHE_TTL_MS) {
      this.cache.delete(key);
      return null;
    }

    return entry.enabled;
  }

  private setCache(key: string, enabled: boolean): void {
    // Eviction check
    if (this.cache.size >= FeatureFlagsService.MAX_CACHE_SIZE) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== undefined) this.cache.delete(firstKey);
    }

    this.cache.set(key, { enabled, fetchedAt: Date.now() });
  }

  private invalidateCacheForKey(featureKey: string): void {
    for (const key of this.cache.keys()) {
      if (key.endsWith(`:${featureKey}`)) {
        this.cache.delete(key);
      }
    }
  }

  private invalidateCacheForTenant(tenantId: string, featureKey: string): void {
    this.cache.delete(`${tenantId}:${featureKey}`);
    this.cache.delete(`global:${featureKey}`);
  }

  /**
   * Clear all cached entries (exposed for testing).
   */
  clearCache(): void {
    this.cache.clear();
  }
}
