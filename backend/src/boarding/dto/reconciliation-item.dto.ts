import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { BOARDING_RECONCILIATION_RESOLUTIONS } from './resolve-reconciliation.dto';

/** Item kinds of GET /boarding/reconciliation-items (spec API Requirements). */
export const BOARDING_RECONCILIATION_KIND = {
  UNCERTAIN_OCCUPANCY: 'UNCERTAIN_OCCUPANCY',
  TRANSITION_OUT_OF_ORDER: 'TRANSITION_OUT_OF_ORDER',
  RETURN_DISCREPANCY: 'RETURN_DISCREPANCY',
  RETURN_OVERDUE: 'RETURN_OVERDUE',
} as const;

export type BoardingReconciliationKind =
  (typeof BOARDING_RECONCILIATION_KIND)[keyof typeof BOARDING_RECONCILIATION_KIND];

/** Where an item's open fact lives. Stored on every resolution fact. */
export const BOARDING_RECONCILIATION_SOURCE = {
  OCCUPANCY_OBSERVATION: 'OCCUPANCY_OBSERVATION',
  RETURN_DISCREPANCY: 'RETURN_DISCREPANCY',
  OVERDUE_RETURN: 'OVERDUE_RETURN',
} as const;

export type BoardingReconciliationSource =
  (typeof BOARDING_RECONCILIATION_SOURCE)[keyof typeof BOARDING_RECONCILIATION_SOURCE];

/** Query for the reconciliation list: keyset cursor, default 25, at most 100. */
export class BoardingReconciliationItemsQueryDto {
  @ApiPropertyOptional({
    description: 'Page size (1-100, default 25)',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description:
      'Opaque keyset cursor from the previous page (meta.nextCursor)',
    maxLength: 512,
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  after?: string;

  @ApiPropertyOptional({
    description:
      'Only items of this dormitory; a dormitory outside the caller assignments is 404',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  dormitory_id?: string;
}

/**
 * One of the two sides of an item. A side that was never observed is
 * NOT_RECORDED with null times: an expected time is never an observation.
 */
export class BoardingReconciliationObservationDto {
  @ApiProperty({
    description:
      'OCCUPANCY_OBSERVATION, RETURN_ATTEMPT, DEPARTURE_ATTEMPT, DEPARTURE or RETURN',
  })
  kind!: string;

  @ApiProperty({ enum: ['RECORDED', 'NOT_RECORDED'] })
  status!: 'RECORDED' | 'NOT_RECORDED';

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  observation_id!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: Date })
  observed_at!: Date | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  observed_by!: string | null;

  @ApiProperty({
    description: 'PRESENT or ABSENT for occupancy observations; otherwise null',
    nullable: true,
    type: String,
  })
  physical_state!: string | null;

  @ApiProperty({
    description: 'Observed location label for occupancy observations',
    nullable: true,
    type: String,
  })
  location!: string | null;
}

/** The latest resolution fact of an item, if any. */
export class BoardingReconciliationLatestResolutionDto {
  @ApiProperty({ enum: [...BOARDING_RECONCILIATION_RESOLUTIONS] })
  resolution!: string;

  @ApiProperty({ minimum: 1 })
  version!: number;

  @ApiProperty({ format: 'uuid' })
  resolved_by!: string;

  @ApiProperty({ format: 'date-time' })
  resolved_at!: Date;

  @ApiProperty({
    description:
      'Free-text reason; null unless the caller holds WELFARE_READ for the dormitory',
    nullable: true,
    type: String,
  })
  reason!: string | null;
}

export class BoardingReconciliationItemDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Use with POST .../{id}/resolve',
  })
  id!: string;

  @ApiProperty({ enum: Object.values(BOARDING_RECONCILIATION_KIND) })
  kind!: BoardingReconciliationKind;

  @ApiProperty({
    description:
      'Typed sub-kind (e.g. RETURN_WITHOUT_DEPARTURE, DEPARTURE_AFTER_RETURN)',
    nullable: true,
    type: String,
  })
  detail_kind!: string | null;

  @ApiProperty({ enum: ['OPEN', 'ESCALATED'] })
  status!: 'OPEN' | 'ESCALATED';

  @ApiProperty({
    description: 'Current version; send it as base_version when resolving',
    minimum: 0,
  })
  version!: number;

  @ApiProperty({ format: 'uuid' })
  learner_id!: string;

  @ApiProperty({ format: 'uuid' })
  dormitory_id!: string;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  leave_id!: string | null;

  @ApiProperty({ format: 'date-time' })
  opened_at!: Date;

  @ApiProperty({
    description:
      'Expected return time for an overdue return: an expectation, never an observed arrival',
    format: 'date-time',
    nullable: true,
    type: Date,
  })
  expected_return_at!: Date | null;

  @ApiProperty({ type: [BoardingReconciliationObservationDto] })
  observations!: BoardingReconciliationObservationDto[];

  @ApiProperty({
    enum: [...BOARDING_RECONCILIATION_RESOLUTIONS],
    isArray: true,
  })
  resolution_options!: string[];

  @ApiProperty({
    type: BoardingReconciliationLatestResolutionDto,
    nullable: true,
  })
  latest_resolution!: BoardingReconciliationLatestResolutionDto | null;
}

export class BoardingReconciliationPageMetaDto {
  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class BoardingReconciliationItemsPageDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty({ type: [BoardingReconciliationItemDto] })
  data!: BoardingReconciliationItemDto[];

  @ApiProperty({ type: BoardingReconciliationPageMetaDto })
  meta!: BoardingReconciliationPageMetaDto;
}
