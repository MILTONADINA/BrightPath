import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FeatureFlagsCoreService } from './feature-flags-core.service';
import { CreateFeatureFlagDto, UpdateFeatureFlagDto } from './dto';

/**
 * Feature Flags Admin Service — write/management methods.
 * Handles createFlag, setFlag, setTenantOverride, removeOverride.
 */
@Injectable()
export class FeatureFlagsAdminService {
  private readonly logger = new Logger(FeatureFlagsAdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly core: FeatureFlagsCoreService,
  ) {}

  /**
   * Create a new feature flag.
   */
  async createFlag(dto: CreateFeatureFlagDto) {
    const existing = await this.core.findFlagByKey(dto.key);
    if (existing) {
      throw new ConflictException(`Feature flag '${dto.key}' already exists`);
    }

    const defaultEnabled = dto.default_enabled ?? false;

    await this.prisma.$executeRaw`
      INSERT INTO feature_flags (key, name, description, is_enabled, default_enabled)
      VALUES (${dto.key}, ${dto.name}, ${dto.description ?? null}, ${defaultEnabled}, ${defaultEnabled})
    `;

    this.core.invalidateCacheForKey(dto.key);
    return this.core.findFlagByKey(dto.key);
  }

  /**
   * Update a global feature flag's default.
   */
  async setFlag(featureKey: string, dto: UpdateFeatureFlagDto) {
    const existing = await this.core.findFlagByKey(featureKey);
    if (!existing) {
      throw new NotFoundException(`Feature flag '${featureKey}' not found`);
    }

    const name = dto.name ?? existing.name;
    const description = dto.description ?? existing.description;
    const defaultEnabled =
      dto.default_enabled ?? existing.default_enabled ?? existing.is_enabled;

    await this.prisma.$executeRaw`
      UPDATE feature_flags
      SET name = ${name},
          description = ${description},
          is_enabled = ${defaultEnabled},
          default_enabled = ${defaultEnabled},
          updated_at = NOW()
      WHERE key = ${featureKey}
    `;

    this.core.invalidateCacheForKey(featureKey);
    return this.core.findFlagByKey(featureKey);
  }

  /**
   * Set a per-tenant feature flag override.
   */
  async setTenantOverride(
    tenantId: string,
    featureKey: string,
    enabled: boolean,
  ) {
    const flag = await this.core.findFlagByKey(featureKey);
    if (!flag) {
      throw new NotFoundException(`Feature flag '${featureKey}' not found`);
    }

    await this.prisma.$executeRaw`
      INSERT INTO tenant_feature_overrides (tenant_id, feature_key, enabled)
      VALUES (${tenantId}::uuid, ${featureKey}, ${enabled})
      ON CONFLICT (tenant_id, feature_key)
      DO UPDATE SET enabled = ${enabled}, updated_at = NOW()
    `;

    this.core.invalidateCacheForTenant(tenantId, featureKey);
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

    this.core.invalidateCacheForTenant(tenantId, featureKey);
    return { success: true };
  }
}
