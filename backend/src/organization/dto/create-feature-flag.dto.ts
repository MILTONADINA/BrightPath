import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/**
 * Body for POST /organization/feature-flags — create/upsert a per-tenant
 * feature-flag override.
 *
 * The tenant is ALWAYS derived from the JWT; a body `tenant_id` is accepted only
 * to satisfy the global forbidNonWhitelisted pipe and is ignored.
 * `rollout_percentage` and `metadata` have no backing column on
 * `tenant_feature_overrides` (id, tenant_id, feature_key, is_enabled,
 * created_at, updated_at) — they are accepted but not persisted; the response
 * surfaces metadata as an empty object and omits rollout_percentage.
 *
 * The qualified name keeps Swagger from publishing the platform flag-definition
 * fields (key/name) for this tenant override route.
 */
export class OrganizationCreateFeatureFlagDto {
  @ApiPropertyOptional({
    description: 'Ignored — tenant is taken from the JWT',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiProperty({ description: 'Feature flag key (kebab-case)', maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  feature_key!: string;

  @ApiProperty({ description: 'Enabled state for this tenant' })
  @IsBoolean()
  is_enabled!: boolean;

  @ApiPropertyOptional({ description: 'Not persisted (no backing column)' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100)
  rollout_percentage?: number;

  @ApiPropertyOptional({ description: 'Not persisted (no backing column)' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
