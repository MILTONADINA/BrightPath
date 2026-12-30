import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

/** Lifecycle states of a timetable version (migration 20261110175600 CHECK). */
export const TIMETABLE_VERSION_LIST_STATES = [
  'draft',
  'validated',
  'published',
  'superseded',
  'withdrawn',
] as const;
export type TimetableVersionListState =
  (typeof TIMETABLE_VERSION_LIST_STATES)[number];

/**
 * Status of a clash exception at read time, relative to the school's current policy:
 * `stale` when the policy or accommodation version it was drafted under is no longer
 * current (publication refuses it, TIMETABLE.POLICY_STALE), `expired` when its expiry
 * has passed, otherwise `active`. Stale takes precedence over expired.
 */
export const TIMETABLE_VERSION_EXCEPTION_STATUSES = [
  'active',
  'expired',
  'stale',
] as const;
export type TimetableVersionExceptionStatus =
  (typeof TIMETABLE_VERSION_EXCEPTION_STATUSES)[number];

/** Keyset page bounds shared by the two list reads: default 25, at most 100. */
export const TIMETABLE_VERSION_LIST_DEFAULT_LIMIT = 25;
export const TIMETABLE_VERSION_LIST_MAX_LIMIT = 100;

export class TimetableVersionListPageQueryDto {
  @ApiPropertyOptional({
    minimum: 1,
    maximum: TIMETABLE_VERSION_LIST_MAX_LIMIT,
    default: TIMETABLE_VERSION_LIST_DEFAULT_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Id of the last item of the previous page (keyset cursor)',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class TimetableVersionListQueryDto extends TimetableVersionListPageQueryDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Only versions of this academic period',
  })
  @IsOptional()
  @IsUUID()
  period_id?: string;

  @ApiPropertyOptional({ enum: TIMETABLE_VERSION_LIST_STATES })
  @IsOptional()
  @IsIn(TIMETABLE_VERSION_LIST_STATES)
  state?: TimetableVersionListState;
}

export class TimetableVersionListPageMetaDto {
  @ApiProperty({ minimum: 1, maximum: TIMETABLE_VERSION_LIST_MAX_LIMIT })
  limit!: number;

  @ApiProperty()
  hasMore!: boolean;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  nextCursor!: string | null;
}

/** One version header. Never carries slot contents. */
export class TimetableVersionListItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ maxLength: 255 }) name!: string;
  @ApiProperty({ format: 'uuid' }) period_id!: string;

  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'Null while draft or validated',
  })
  version_no!: number | null;

  @ApiProperty({ enum: TIMETABLE_VERSION_LIST_STATES })
  state!: TimetableVersionListState;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  published_at!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  withdrawn_at!: string | null;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'The published version this one superseded',
  })
  supersedes!: string | null;

  @ApiProperty({
    minimum: 0,
    description:
      'Publication-pointer version this version was drafted against (stale-base check)',
  })
  base_version!: number;

  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class TimetableVersionListPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [TimetableVersionListItemDto] })
  data!: TimetableVersionListItemDto[];

  @ApiProperty({ type: TimetableVersionListPageMetaDto })
  meta!: TimetableVersionListPageMetaDto;
}

/** One reasoned clash exception of a version, with its read-time status. */
export class TimetableVersionExceptionListItemDto {
  @ApiProperty({ format: 'uuid' }) id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'The draft the exception was recorded on',
  })
  version_id!: string;

  @ApiProperty({ minimum: 1 }) slot_no_a!: number;
  @ApiProperty({ minimum: 1 }) slot_no_b!: number;
  @ApiProperty({ format: 'uuid' }) cohort_id!: string;
  @ApiProperty({ format: 'uuid' }) reviewer_id!: string;
  @ApiProperty({ maxLength: 500 }) reason!: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Exact offering versions the exception was bound to',
  })
  offering_versions!: string[];

  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({ minimum: 1 }) accommodation_version!: number;
  @ApiProperty({ format: 'date-time' }) expires_at!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;

  @ApiProperty({ enum: TIMETABLE_VERSION_EXCEPTION_STATUSES })
  status!: TimetableVersionExceptionStatus;
}

export class TimetableVersionExceptionListPageDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: [TimetableVersionExceptionListItemDto] })
  data!: TimetableVersionExceptionListItemDto[];

  @ApiProperty({ type: TimetableVersionListPageMetaDto })
  meta!: TimetableVersionListPageMetaDto;
}
