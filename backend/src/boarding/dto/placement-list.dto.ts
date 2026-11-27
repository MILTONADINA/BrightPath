import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Placement status as listed; the stored legacy value maps onto this set. */
export const BOARDING_PLACEMENT_LIST_STATUS = {
  RESERVED: 'RESERVED',
  ACTIVE: 'ACTIVE',
  ENDED: 'ENDED',
  UNKNOWN: 'UNKNOWN',
} as const;

export type BoardingPlacementListStatus =
  (typeof BOARDING_PLACEMENT_LIST_STATUS)[keyof typeof BOARDING_PLACEMENT_LIST_STATUS];

const FILTERABLE_STATUSES = ['RESERVED', 'ACTIVE', 'ENDED'] as const;

/** GET /boarding/placements: LIVE_KEYSET cursor, default 25, at most 100. */
export class BoardingPlacementListQueryDto {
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
      'Only this dormitory; a dormitory outside the caller assignments is 404',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  dormitory_id?: string;

  @ApiPropertyOptional({ description: 'Only this learner', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  learner_id?: string;

  @ApiPropertyOptional({
    description: 'Only placements in this status (ended rows are history)',
    enum: [...FILTERABLE_STATUSES],
  })
  @IsOptional()
  @IsIn(FILTERABLE_STATUSES as unknown as string[])
  status?: (typeof FILTERABLE_STATUSES)[number];
}

/**
 * A minimized placement row (FR-002). No reason, review note, notes, welfare,
 * health or conduct field. physical_state is always NOT_RECORDED: a placement
 * never proves presence (FR-003); presence is read from occupancy observations.
 */
export class BoardingPlacementListItemDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  learner_id!: string;

  @ApiProperty({ format: 'uuid' })
  dormitory_id!: string;

  @ApiProperty({ format: 'uuid' })
  room_id!: string;

  @ApiProperty({ nullable: true, type: String })
  bed_number!: string | null;

  @ApiProperty({ format: 'uuid' })
  academic_year_id!: string;

  @ApiProperty({ enum: Object.values(BOARDING_PLACEMENT_LIST_STATUS) })
  status!: BoardingPlacementListStatus;

  @ApiProperty({ format: 'date', example: '2026-01-15' })
  start_date!: string;

  @ApiProperty({ format: 'date', nullable: true, type: String })
  end_date!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  placement_policy_version!: number | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  placed_by!: string | null;

  @ApiProperty({ format: 'date-time' })
  created_at!: Date;

  @ApiProperty({
    enum: ['NOT_RECORDED'],
    description:
      'Always NOT_RECORDED: a placement never proves physical presence or absence',
  })
  physical_state!: 'NOT_RECORDED';
}

export class BoardingPlacementListMetaDto {
  @ApiProperty({ minimum: 0 })
  total!: number;

  @ApiProperty({ minimum: 1, maximum: 100 })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ nullable: true, type: String })
  nextCursor!: string | null;
}

export class BoardingPlacementListPageDto {
  @ApiProperty()
  success!: boolean;

  @ApiProperty({ type: [BoardingPlacementListItemDto] })
  data!: BoardingPlacementListItemDto[];

  @ApiProperty({ type: BoardingPlacementListMetaDto })
  meta!: BoardingPlacementListMetaDto;
}
