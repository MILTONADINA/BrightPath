import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';

const DEVICE_ID = /^[A-Za-z0-9._:-]{1,128}$/;

export const LMS_OFFLINE_MANIFEST_DEFAULT_LIMIT = 25;
export const LMS_OFFLINE_MANIFEST_MAX_LIMIT = 100;

/**
 * Query for GET /offline/preload (FR-001, US-69.1). One ADR-006 leaf school
 * and one registered device; keyset paging over lease ids. The device id is
 * required so the FR-012 per-device counter always applies.
 */
export class LmsOfflineManifestQueryDto {
  @ApiProperty({ format: 'uuid', description: 'ADR-006 leaf school' })
  @IsUUID()
  organization_id!: string;

  @ApiProperty({ description: 'Registered device id (opaque)' })
  @Matches(DEVICE_ID)
  device_id!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor: the next_cursor of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;

  @ApiPropertyOptional({
    minimum: 1,
    maximum: LMS_OFFLINE_MANIFEST_MAX_LIMIT,
    default: LMS_OFFLINE_MANIFEST_DEFAULT_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // FR-015 (feature 79): a numeric literal so the DTO inventory proves the
  // page size is <= 100; equals LMS_OFFLINE_MANIFEST_MAX_LIMIT.
  @Max(100)
  limit?: number;
}

export const LMS_OFFLINE_MANIFEST_STATUSES = [
  'ready',
  'expired',
  'locked',
] as const;
export type LmsOfflineManifestStatus =
  (typeof LMS_OFFLINE_MANIFEST_STATUSES)[number];

/**
 * One manifest entry. It names what the device may hold; it never carries
 * content bytes, a signed URL, the integrity hash or the custody reference.
 * Only a `ready` entry carries usable bounds; `expired` and `locked` entries
 * are status-only so the device locks the partition at this contact.
 */
export class LmsOfflineManifestEntryDto {
  @ApiProperty({ format: 'uuid' }) lease_id!: string;
  @ApiProperty({ format: 'uuid' }) authorization_id!: string;
  @ApiProperty() resource_kind!: string;
  @ApiProperty({ format: 'uuid' }) resource_id!: string;
  @ApiProperty() resource_version!: string;
  @ApiProperty({ enum: LMS_OFFLINE_MANIFEST_STATUSES })
  status!: LmsOfflineManifestStatus;
  @ApiProperty({ type: Number, nullable: true }) byte_bound!: number | null;
  @ApiProperty({ type: Number, nullable: true }) item_bound!: number | null;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
}

export class LmsOfflineManifestPageDto {
  @ApiProperty({ type: [LmsOfflineManifestEntryDto] })
  items!: LmsOfflineManifestEntryDto[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  next_cursor!: string | null;
}

/**
 * FR-005 data-cost acknowledgement for a costly transfer (pack download).
 * Absent or false means the server answers the warning key and transfers
 * nothing; the client shows the approved warning text, then retries.
 */
export class LmsOfflineTransferAckDto {
  @ApiPropertyOptional({
    type: Boolean,
    default: false,
    description: 'The approved data-cost warning was shown and accepted',
  })
  @IsOptional()
  @IsBoolean()
  data_cost_warning_acknowledged?: boolean;
}
