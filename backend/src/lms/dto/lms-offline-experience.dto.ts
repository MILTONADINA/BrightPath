import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const DEVICE_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const REF = /^[A-Za-z0-9._:/-]{1,128}$/;
const SHA256_HEX = /^[a-f0-9]{64}$/;

/**
 * Preload authorization request (FR-001). Bounds, expiry, custody key, data
 * class, integrity proof, revocation and device-loss rules are optional at
 * the wire only so the service can answer the per-input 422 code; any absent
 * value refuses the preload before any domain read.
 */
export class LmsOfflinePreloadAuthorizeDto {
  @ApiProperty({ format: 'uuid', description: 'Logical-effect key' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ enum: ['course_material'] })
  @IsIn(['course_material'])
  resource_kind!: 'course_material';

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  resource_id!: string;

  @ApiProperty({ description: 'Version the client read online' })
  @IsString()
  @Length(1, 64)
  resource_version!: string;

  @ApiProperty({ description: 'Registered device id (opaque)' })
  @Matches(DEVICE_ID)
  device_id!: string;

  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  byte_bound?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  item_bound?: number;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true })
  expires_at?: string;

  @ApiPropertyOptional({
    description: 'Custody key reference (never key material)',
  })
  @IsOptional()
  @Matches(REF)
  custody_key_ref?: string;

  @ApiPropertyOptional({ description: 'Profile-listed data class' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  data_class?: string;

  @ApiPropertyOptional({ description: 'SHA-256 of the projection, hex' })
  @IsOptional()
  @Matches(SHA256_HEX)
  integrity_hash?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(REF)
  revocation_rule_ref?: string;

  @ApiPropertyOptional({ description: 'Device-loss recovery rule reference' })
  @IsOptional()
  @Matches(REF)
  recovery_rule_ref?: string;
}

/** Lease renewal (FR-001, FR-012). The device must be the lease's device. */
export class LmsOfflineLeaseRenewDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ description: 'Registered device id (opaque)' })
  @Matches(DEVICE_ID)
  device_id!: string;
}

export const LMS_OFFLINE_REVOKE_REASONS = [
  'relationship_ended',
  'grant_revoked',
  'device_lost',
  'principal_switched',
  'policy_change',
] as const;

/** Lease/partition revocation; locks at the device's next contact. */
export class LmsOfflineLeaseRevokeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: LMS_OFFLINE_REVOKE_REASONS })
  @IsIn(LMS_OFFLINE_REVOKE_REASONS)
  reason!: (typeof LMS_OFFLINE_REVOKE_REASONS)[number];
}

/** The manifest a preload authorization returns; it carries no content bytes. */
export class LmsOfflineManifestDto {
  @ApiProperty({ format: 'uuid' }) authorization_id!: string;
  @ApiProperty({ format: 'uuid' }) lease_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty() resource_kind!: string;
  @ApiProperty({ format: 'uuid' }) resource_id!: string;
  @ApiProperty() resource_version!: string;
  @ApiProperty() device_id!: string;
  @ApiProperty() data_class!: string;
  @ApiProperty() byte_bound!: number;
  @ApiProperty() item_bound!: number;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiProperty() integrity_hash!: string;
  @ApiProperty() custody_key_ref!: string;
  @ApiProperty() revocation_rule_ref!: string;
  @ApiProperty() recovery_rule_ref!: string;
}

/** A lease as the client sees it; server instants only. */
export class LmsOfflineLeaseDto {
  @ApiProperty({ format: 'uuid' }) lease_id!: string;
  @ApiProperty({ format: 'uuid' }) authorization_id!: string;
  @ApiProperty({ enum: ['active', 'expired', 'revoked', 'superseded'] })
  state!: 'active' | 'expired' | 'revoked' | 'superseded';
  @ApiProperty({ format: 'date-time' }) issued_at!: string;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  revoked_at!: string | null;
}
