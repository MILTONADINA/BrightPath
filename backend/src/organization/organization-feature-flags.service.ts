import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Caller-tenant feature-flag override writes. The global `feature_flags` table
 * and the per-tenant `tenant_feature_overrides` table are managed via raw SQL
 * (they are not Prisma models) — mirroring FeatureFlagsAdminService — so the
 * OrganizationModule stays self-contained without importing FeatureFlagsModule.
 *
 * tenant_id is always supplied by the controller from the JWT, never the body.
 */
@Injectable()
export class OrganizationFeatureFlagsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Upsert a per-tenant override for a flag identified by its kebab-case key.
   */
  async setOverrideByKey(
    tenantId: string,
    featureKey: string,
    enabled: boolean,
  ) {
    const flag = await this.prisma.$queryRaw<Array<{ key: string }>>`
      SELECT key FROM feature_flags WHERE key = ${featureKey} LIMIT 1
    `;
    if (flag.length === 0) {
      throw new NotFoundException(`Feature flag '${featureKey}' not found`);
    }

    await this.prisma.$executeRaw`
      INSERT INTO tenant_feature_overrides (tenant_id, feature_key, is_enabled)
      VALUES (${tenantId}::uuid, ${featureKey}, ${enabled})
      ON CONFLICT (tenant_id, feature_key)
      DO UPDATE SET is_enabled = ${enabled}, updated_at = NOW()
    `;

    return {
      tenant_id: tenantId,
      feature_key: featureKey,
      is_enabled: enabled,
    };
  }

  /**
   * Upsert a per-tenant override for a flag identified by its row id (uuid).
   * Resolves the id back to its key first; 404s if the flag does not exist.
   */
  async setOverrideById(tenantId: string, flagId: string, enabled: boolean) {
    const flag = await this.prisma.$queryRaw<Array<{ key: string }>>`
      SELECT key FROM feature_flags WHERE id = ${flagId}::uuid LIMIT 1
    `;
    if (flag.length === 0) {
      throw new NotFoundException(`Feature flag '${flagId}' not found`);
    }
    return this.setOverrideByKey(tenantId, flag[0].key, enabled);
  }

  /**
   * Create (upsert) a per-tenant feature-flag override and return the persisted
   * row shaped as a TenantFeatureFlag. `rollout_percentage`/`metadata` have no
   * backing column on `tenant_feature_overrides`, so metadata is surfaced as an
   * empty object and rollout_percentage is omitted (see
   * OrganizationCreateFeatureFlagDto).
   */
  async createTenantFlag(
    tenantId: string,
    featureKey: string,
    enabled: boolean,
  ) {
    const flag = await this.prisma.$queryRaw<Array<{ key: string }>>`
      SELECT key FROM feature_flags WHERE key = ${featureKey} LIMIT 1
    `;
    if (flag.length === 0) {
      throw new NotFoundException(`Feature flag '${featureKey}' not found`);
    }
    const rows = await this.prisma.$queryRaw<
      Array<{ id: string; created_at: Date; updated_at: Date }>
    >`
      INSERT INTO tenant_feature_overrides (tenant_id, feature_key, is_enabled)
      VALUES (${tenantId}::uuid, ${featureKey}, ${enabled})
      ON CONFLICT (tenant_id, feature_key)
      DO UPDATE SET is_enabled = ${enabled}, updated_at = NOW()
      RETURNING id, created_at, updated_at
    `;
    const r = rows[0];
    return {
      id: r.id,
      tenant_id: tenantId,
      feature_key: featureKey,
      is_enabled: enabled,
      metadata: {},
      created_at: r.created_at?.toISOString() ?? '',
      updated_at: r.updated_at?.toISOString() ?? '',
    };
  }
}
