import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

/**
 * Feature 39 (FR-015) release-control DTOs. The manifest body is checked by
 * the machine-schema validator in release-manifest-validation.helper.ts,
 * which is the authoritative schema; this DTO only bounds the envelope.
 */
export class ReleaseControlAdmitManifestDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable intent id (ZERO_OR_ONE).',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Tenant the manifest must bind to (wrong-tenant check).',
  })
  @IsUUID()
  target_tenant_id!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Signed release/profile manifest.',
  })
  @IsObject()
  manifest!: Record<string, unknown>;
}

export class ReleaseControlActivateDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 120, description: 'An admitted manifest id.' })
  @IsString()
  @Length(1, 120)
  @Matches(/^[A-Za-z0-9._:-]+$/)
  manifest_id!: string;

  @ApiProperty({
    maximum: Number.MAX_SAFE_INTEGER,
    minimum: 0,
    description: 'Generation the caller saw (compare-and-swap).',
  })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  expected_prior_generation!: number;
}

export class ReleaseControlRollbackDto extends ReleaseControlActivateDto {}

export class ReleaseControlEmergencyDisableDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @Length(1, 500)
  reason!: string;
}

export class ReleaseControlReceiptQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (receipt id).',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class ReleaseControlReceiptDto {
  @ApiProperty({ format: 'uuid' }) receipt_id!: string;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ enum: ['ADMIT', 'ACTIVATE', 'ROLLBACK', 'EMERGENCY_DISABLE'] })
  action!: string;
  @ApiProperty({
    enum: ['ADMITTED', 'REFUSED', 'ACTIVATED', 'DENIED', 'DISABLED'],
  })
  result!: string;
  @ApiProperty({ type: [String] }) reasons!: string[];
  @ApiPropertyOptional({ type: String, nullable: true }) manifest_id?:
    string | null;
  @ApiPropertyOptional({ nullable: true }) generation?: number | null;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class ReleaseControlReceiptPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [ReleaseControlReceiptDto] })
  items!: ReleaseControlReceiptDto[];
  @ApiPropertyOptional({ type: String, nullable: true, format: 'uuid' })
  next_cursor!: string | null;
}

export class ReleaseControlDisableResultDto extends ReleaseControlReceiptDto {
  @ApiProperty({
    description: 'False when only the pre-admitted local policy applied.',
  })
  durable!: boolean;
}

/** Bound kept here so validators and tests share it. */
export const RELEASE_CONTROL_MAX_MANIFEST_OPERATIONS = 2000;
