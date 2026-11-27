import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  PRELOAD_STALE_REASONS,
  PRELOAD_UNAVAILABLE_REASONS,
} from '../../offline/offline-preload.types';

const REASONS = [...PRELOAD_UNAVAILABLE_REASONS, ...PRELOAD_STALE_REASONS];

/** GET /sync/datasets/:datasetId/preload path (US-57.1). */
export class SyncDatasetPreloadParamsDto {
  @ApiProperty({
    description: 'Named dataset id from the closed list',
    example: 'staff_offline_preload',
    pattern: '^[a-z][a-z0-9_]{0,63}$',
  })
  @IsString()
  @Matches(/^[a-z][a-z0-9_]{0,63}$/)
  datasetId!: string;
}

/**
 * Query of one preload page. The principal and tenant come from the verified
 * session; the school is the one ADR-006 leaf this partition is leased for.
 * No client clock is accepted anywhere (FR-003).
 */
export class SyncDatasetPreloadQueryDto {
  @ApiProperty({ format: 'uuid', description: 'School leaf of the partition' })
  @IsUUID('all')
  school_id!: string;

  @ApiPropertyOptional({
    maxLength: 4096,
    description: 'Signed keyset cursor from the previous page',
  })
  @IsOptional()
  @IsString()
  @MaxLength(4096)
  @Matches(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/)
  cursor?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class SyncDatasetLeaseSummaryDto {
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  lease_id!: string | null;

  @ApiProperty({ enum: ['ACTIVE', 'EXPIRED', 'REVOKED', 'UNAVAILABLE'] })
  state!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  issued_at!: string | null;

  @ApiProperty({
    format: 'date-time',
    nullable: true,
    type: String,
    description: 'Server-issued monotonic expiry',
  })
  expires_at!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    description: 'HMAC-signed lease',
  })
  token!: string | null;
}

export class SyncDatasetCapacityDto {
  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'integer' },
    description: 'Row bound per collection',
  })
  max_rows!: Record<string, number>;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Byte bound; null while the profile has not decided one',
  })
  max_bytes!: number | null;
}

export class SyncDatasetDescriptorDto {
  @ApiProperty() dataset_id!: string;
  @ApiProperty() schema_version!: number;
  @ApiProperty({ nullable: true, type: String }) source_version!: string | null;
  @ApiProperty({ format: 'date-time' }) observed_at!: string;
  @ApiProperty({ enum: ['COMPLETE', 'PARTIAL', 'NONE'] }) completeness!: string;
  @ApiProperty() page_count!: number;
  @ApiProperty({ type: [String] }) truncated_collections!: string[];
  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  expires_at!: string | null;
  @ApiProperty({ type: SyncDatasetCapacityDto })
  capacity!: SyncDatasetCapacityDto;
  @ApiProperty({ nullable: true, type: String }) revocation_policy!:
    string | null;
  @ApiProperty({ type: SyncDatasetLeaseSummaryDto })
  lease!: SyncDatasetLeaseSummaryDto;
  @ApiProperty({ enum: ['AVAILABLE', 'UNAVAILABLE', 'STALE'] }) status!: string;
  @ApiProperty({ enum: REASONS, isArray: true }) reasons!: string[];
}

export class SyncDatasetPreloadCollectionsDto {
  @ApiProperty({ type: 'array', items: { type: 'object' }, maxItems: 100 })
  students!: Record<string, unknown>[];
  @ApiProperty({ type: 'array', items: { type: 'object' }, maxItems: 100 })
  classes!: Record<string, unknown>[];
  @ApiProperty({ type: 'array', items: { type: 'object' }, maxItems: 100 })
  subjects!: Record<string, unknown>[];
  @ApiProperty({ type: 'array', items: { type: 'object' }, maxItems: 100 })
  attendance!: Record<string, unknown>[];
  @ApiProperty({ type: 'array', items: { type: 'object' }, maxItems: 100 })
  messages!: Record<string, unknown>[];
}

export class SyncDatasetPreloadPageDto {
  @ApiProperty({ type: SyncDatasetDescriptorDto })
  dataset!: SyncDatasetDescriptorDto;
  @ApiProperty({ minimum: 1 }) page!: number;
  @ApiProperty({ type: SyncDatasetPreloadCollectionsDto })
  collections!: SyncDatasetPreloadCollectionsDto;
  @ApiProperty({
    nullable: true,
    type: String,
    description: 'Null on the last page',
  })
  next_cursor!: string | null;
}
