import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';

/**
 * Feature 59 FR-004/FR-005 (BP-BLUEPRINT-0751-001): acquisition records and
 * versioned condition/location contracts. The global ValidationPipe runs with
 * whitelist + forbidNonWhitelisted, so a body carrying `photo_url`,
 * `evidence_url`, `current_value`, `tenant_id`, `organization_id` or any other
 * undeclared field is refused (400). Money travels as exact strings.
 */

/** Opaque keyset cursor (base64url of the last row's sort key). */
const CURSOR = /^[A-Za-z0-9_-]{1,200}$/;

export class AssetEvidencePageQueryDto {
  @ApiPropertyOptional({ description: 'Opaque keyset cursor from next_cursor' })
  @IsOptional()
  @IsString()
  @Matches(CURSOR)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

/**
 * Appends one condition/location version. `baseVersion` is the version the
 * caller observed (0 only for an asset that has no version yet); a stale base
 * answers 409 ASSET.CONDITION.STALE and nothing is written. At least one of
 * `condition` or `location` is required; the one not sent is carried forward
 * from the base version.
 */
export class AssetEvidenceConditionEventDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Stable operation id (idempotency); same as Idempotency-Key',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    example: 1,
    minimum: 0,
    description: 'Condition/location version the caller observed',
  })
  @IsInt()
  @Min(0)
  @Max(2147483000)
  baseVersion!: number;

  @ApiPropertyOptional({ example: 'fair', maxLength: 50 })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  condition?: string;

  // Required when `condition` is absent, so an empty event is refused.
  @ApiPropertyOptional({ example: 'Science Lab 2', maxLength: 255 })
  @ValidateIf((o: AssetEvidenceConditionEventDto) => o.condition === undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ maxLength: 500, description: 'Why it changed' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

// ============ responses ============

export class AssetEvidenceMoneyDto {
  @ApiProperty({
    nullable: true,
    type: String,
    example: '25000.5000',
    description: 'Exact decimal string; null when not recorded',
  })
  amount!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    example: 'KES',
    description: 'ISO-4217; null means unknown (never defaulted or converted)',
  })
  currency!: string | null;
}

export class AssetEvidenceFileRefDto {
  @ApiProperty({
    format: 'uuid',
    description:
      'Private file id under the file lifecycle (OWNER-FILE-001); never a URL',
  })
  file_id!: string;
}

export class AssetEvidenceAcquisitionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) asset_id!: string;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ nullable: true, type: String })
  acquisition_ref!: string | null;
  @ApiProperty({ nullable: true, type: String, example: '2025-01-15' })
  acquired_on!: string | null;
  @ApiProperty({ nullable: true, type: String }) supplier!: string | null;
  @ApiProperty({ type: AssetEvidenceMoneyDto })
  purchase!: AssetEvidenceMoneyDto;
  @ApiProperty({ nullable: true, type: String, example: '2027-01-15' })
  warranty_expiry!: string | null;
  @ApiProperty({ nullable: true, type: AssetEvidenceFileRefDto })
  evidence!: AssetEvidenceFileRefDto | null;
  @ApiProperty({ enum: ['REGISTRATION', 'BACKFILL'] }) source!: string;
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  created_by!: string | null;
  @ApiProperty() created_at!: string;
}

export class AssetEvidenceAcquisitionPageDto {
  @ApiProperty({ format: 'uuid' }) asset_id!: string;
  @ApiProperty({ type: [AssetEvidenceAcquisitionDto] })
  items!: AssetEvidenceAcquisitionDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class AssetEvidenceConditionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ nullable: true, type: Number }) base_version!: number | null;
  @ApiProperty({ enum: ['OPENING', 'CHANGED'] }) event_type!: string;
  @ApiProperty({ nullable: true, type: String }) condition!: string | null;
  @ApiProperty({ nullable: true, type: String }) location!: string | null;
  @ApiProperty({ nullable: true, type: String }) reason!: string | null;
  @ApiProperty({ format: 'uuid' }) organization_id!: string;
  @ApiProperty({ nullable: true, type: String, format: 'uuid' })
  created_by!: string | null;
  @ApiProperty() created_at!: string;
}

export class AssetEvidenceConditionHistoryDto {
  @ApiProperty({ format: 'uuid' }) asset_id!: string;
  @ApiProperty({
    description: 'Latest version (0 when none); send it as baseVersion',
  })
  current_version!: number;
  @ApiProperty({
    type: [AssetEvidenceConditionDto],
    description: 'Newest version first',
  })
  items!: AssetEvidenceConditionDto[];
  @ApiProperty({ nullable: true, type: String }) next_cursor!: string | null;
}

export class AssetEvidenceConditionRecordDto extends AssetEvidenceConditionDto {
  @ApiProperty({
    description: 'True when an earlier identical intent answered',
  })
  replayed!: boolean;
}
