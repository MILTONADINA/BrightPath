import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export const TIMETABLE_VERSION_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
export const TIMETABLE_VERSION_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** Provisional LB-33 planning ceilings, recorded as policy (FR-019). */
export const TIMETABLE_MAX_SLOTS_PER_VERSION = 2000;
export const TIMETABLE_MAX_SLOTS_PER_REQUEST = 500;

export const TIMETABLE_ALLOCATION_MODELS = [
  'personal_registration',
  'fixed_cohort',
] as const;
export const TIMETABLE_COLLISION_RULES = [
  'reject',
  'exception_allowed',
] as const;

/** School-supplied scheduling policy (LB-07). Nothing here has a default. */
export class TimetableVersionPolicyDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ enum: TIMETABLE_ALLOCATION_MODELS })
  @IsIn(TIMETABLE_ALLOCATION_MODELS)
  allocation_model!: (typeof TIMETABLE_ALLOCATION_MODELS)[number];

  @ApiProperty({ enum: TIMETABLE_COLLISION_RULES })
  @IsIn(TIMETABLE_COLLISION_RULES)
  collision_rule!: (typeof TIMETABLE_COLLISION_RULES)[number];

  @ApiProperty({ minimum: 0, maximum: 240 })
  @IsInt()
  @Min(0)
  @Max(240)
  margin_before_min!: number;

  @ApiProperty({ minimum: 0, maximum: 240 })
  @IsInt()
  @Min(0)
  @Max(240)
  margin_after_min!: number;

  @ApiProperty({ minimum: 0, maximum: 43200 })
  @IsInt()
  @Min(0)
  @Max(43200)
  notice_minutes!: number;

  @ApiProperty({ minimum: 1, maximum: 525600 })
  @IsInt()
  @Min(1)
  @Max(525600)
  custody_minutes!: number;

  @ApiProperty({ maximum: 2147483647, minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  accommodation_version!: number;

  @ApiProperty({ minimum: 1, maximum: TIMETABLE_MAX_SLOTS_PER_VERSION })
  @IsInt()
  @Min(1)
  @Max(TIMETABLE_MAX_SLOTS_PER_VERSION)
  max_slots_per_version!: number;

  @ApiProperty({ minimum: 1, maximum: TIMETABLE_MAX_SLOTS_PER_REQUEST })
  @IsInt()
  @Min(1)
  @Max(TIMETABLE_MAX_SLOTS_PER_REQUEST)
  max_slots_per_request!: number;
}

export class TimetableVersionCreateDraftDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ maxLength: 255 })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'terms.id of the academic period',
  })
  @IsUUID()
  period_id!: string;
}

/** One school-local recurring slot. Times are wall-clock in the school timezone. */
export class TimetableVersionSlotDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_section_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  offering_version_id?: string;

  @ApiProperty({
    minimum: 1,
    maximum: 7,
    description: 'ISO weekday, Monday = 1',
  })
  @IsInt()
  @Min(1)
  @Max(7)
  local_day!: number;

  @ApiProperty({ example: '08:00' })
  @Matches(TIMETABLE_VERSION_TIME_PATTERN)
  local_start!: string;

  @ApiProperty({ example: '08:40' })
  @Matches(TIMETABLE_VERSION_TIME_PATTERN)
  local_end!: string;

  @ApiProperty({ example: '2026-09-07' })
  @Matches(TIMETABLE_VERSION_DATE_PATTERN)
  local_date_from!: string;

  @ApiProperty({ example: '2026-12-11' })
  @Matches(TIMETABLE_VERSION_DATE_PATTERN)
  local_date_to!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  room_id?: string;

  @ApiProperty({ type: [String], format: 'uuid' })
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  staff_ids!: string[];

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  cohort_ids?: string[];

  @ApiPropertyOptional({ type: [String], format: 'uuid' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  resource_ids?: string[];
}

export class TimetableVersionSaveEntriesDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Draft revision the editor last saw',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_revision!: number;

  @ApiProperty({ enum: ['replace', 'append'] })
  @IsIn(['replace', 'append'])
  mode!: 'replace' | 'append';

  @ApiProperty({
    type: [TimetableVersionSlotDto],
    description: `At most ${TIMETABLE_MAX_SLOTS_PER_REQUEST} slots per request`,
  })
  @IsArray()
  @ArrayMaxSize(TIMETABLE_MAX_SLOTS_PER_REQUEST)
  @ValidateNested({ each: true })
  @Type(() => TimetableVersionSlotDto)
  slots!: TimetableVersionSlotDto[];
}

export class TimetableVersionPublishDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Draft revision that was validated',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_version!: number;
}

export class TimetableVersionWithdrawDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Publication pointer version the caller last observed',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ example: '2026-11-20T09:00:00Z' })
  @IsISO8601({ strict: true })
  effective_at!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notice_message?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;
}

export class TimetableVersionExceptionDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  slot_no_a!: number;

  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  slot_no_b!: number;

  @ApiProperty({
    format: 'uuid',
    description: 'The cohort the two slots overlap on',
  })
  @IsUUID()
  cohort_id!: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason!: string;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'Exact offering versions',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  offering_version_ids!: string[];

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description: 'Accommodation policy version drafted under',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  accommodation_version!: number;

  @ApiProperty({ example: '2027-01-31T00:00:00Z' })
  @IsISO8601({ strict: true })
  expires_at!: string;
}

export class TimetableVersionCurrentQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  period_id?: string;

  @ApiPropertyOptional({ enum: ['mine', 'school'] })
  @IsOptional()
  @IsIn(['mine', 'school'])
  scope?: 'mine' | 'school';

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Slot number after which the page starts',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  cursor?: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    description: 'Pointer version of the caller cache, for gap detection',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(2147483647)
  since_pointer_version?: number;

  @ApiPropertyOptional({
    description: 'When the caller cache was last observed (ISO 8601)',
  })
  @IsOptional()
  @IsISO8601({ strict: true })
  cache_observed_at?: string;
}

export class TimetableVersionUtilizationQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  period_id!: string;

  @ApiProperty({ example: '2026-09-07' })
  @Matches(TIMETABLE_VERSION_DATE_PATTERN)
  from!: string;

  @ApiProperty({ example: '2026-09-30' })
  @Matches(TIMETABLE_VERSION_DATE_PATTERN)
  to!: string;
}

export class TimetableVersionPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Id after which the page starts',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class TimetableVersionDraftViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ enum: ['draft', 'validated'] }) state!: string;
  @ApiProperty({ format: 'uuid' }) period_id!: string;
  @ApiProperty() school_timezone!: string;
  @ApiProperty() revision!: number;
  @ApiProperty() base_version!: number;
  @ApiProperty() slot_count!: number;
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty({
    description: 'True only after a deliberate validation with no errors',
  })
  valid!: boolean;
  @ApiProperty({
    type: [Object],
    description: 'Validation errors, one per collision',
  })
  errors!: Record<string, unknown>[];
}

export class TimetableVersionPublishedViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: ['published', 'superseded', 'withdrawn'] })
  state!: string;
  @ApiProperty({ format: 'uuid' }) period_id!: string;
  @ApiProperty() school_timezone!: string;
  @ApiProperty({ type: Object }) provenance!: Record<string, unknown>;
}

/* ---- GET /timetables/current response (FR-013, FR-015, US-89.6) ---- */

export class TimetableVersionCurrentVersionDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ type: Number, nullable: true }) version_no!: number | null;
  @ApiProperty({ enum: ['published'] }) state!: 'published';
  @ApiProperty({ format: 'uuid' }) period_id!: string;
  @ApiProperty({ example: 'Africa/Nairobi' }) school_timezone!: string;
}

export class TimetableVersionWithdrawalNoticeDto {
  @ApiProperty({ format: 'date-time' }) effective_at!: string;
  @ApiProperty({ type: String, nullable: true })
  notice_message!: string | null;
}

export class TimetableVersionFreshnessDto {
  @ApiProperty({ enum: ['live', 'withdrawal_scheduled'] })
  state!: 'live' | 'withdrawal_scheduled';
  @ApiProperty({
    format: 'date-time',
    description: 'Server observation time of the authorization',
  })
  observed_at!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  published_at!: string | null;
  @ApiProperty({ type: Number, nullable: true })
  custody_minutes!: number | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  custody_expires_at!: string | null;
  @ApiProperty({
    description:
      'True when the caller cache is older than the custody boundary',
  })
  cache_expired!: boolean;
  @ApiProperty({ type: TimetableVersionWithdrawalNoticeDto, nullable: true })
  withdrawal!: TimetableVersionWithdrawalNoticeDto | null;
}

export class TimetableVersionResyncDto {
  @ApiProperty({ description: 'A scoped full resync is required' })
  required!: boolean;
  @ApiProperty({ type: String, enum: ['cursor_gap'], nullable: true })
  reason!: 'cursor_gap' | null;
  @ApiProperty() pointer_version!: number;
}

export class TimetableVersionViewLabelsDto {
  @ApiProperty({ type: [String], example: ['2026-10-25'] })
  dst_transition_dates!: string[];
}

/** One school-local slot of the current view, with screen-reader display names. */
export class TimetableVersionCurrentSlotDto {
  @ApiProperty() slot_no!: number;
  @ApiProperty({ format: 'uuid' }) class_section_id!: string;
  @ApiProperty({ format: 'uuid' }) subject_id!: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Subject name; null when it is not resolvable inside the caller school',
  })
  subject_name!: string | null;
  @ApiProperty({ minimum: 1, maximum: 7 }) local_day!: number;
  @ApiProperty({ example: '08:00' }) local_start!: string;
  @ApiProperty({ example: '08:40' }) local_end!: string;
  @ApiProperty({ example: '2026-09-07' }) local_date_from!: string;
  @ApiProperty({ example: '2026-12-11' }) local_date_to!: string;
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  room_id!: string | null;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Room name; null when there is no room or it is not a room of the caller school',
  })
  room_name!: string | null;
  @ApiProperty({ type: [String], format: 'uuid' }) staff_ids!: string[];
  @ApiProperty({ description: 'A clock change falls inside the date range' })
  dst_affected!: boolean;
}

export class TimetableVersionCurrentMetaDto {
  @ApiProperty({ minimum: 1, maximum: 100 }) limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: Number, nullable: true }) nextCursor!: number | null;
}

export class TimetableVersionCurrentViewDto {
  @ApiProperty({
    enum: ['LIVE_KEYSET'],
    description:
      'Paging mode (API_DESIGN_SPEC §1): each page reflects current authorized state; no snapshot completeness claim',
  })
  pagination!: 'LIVE_KEYSET';
  @ApiProperty({ type: TimetableVersionCurrentVersionDto })
  version!: TimetableVersionCurrentVersionDto;
  @ApiProperty({ type: TimetableVersionFreshnessDto })
  freshness!: TimetableVersionFreshnessDto;
  @ApiProperty({ type: TimetableVersionResyncDto })
  resync!: TimetableVersionResyncDto;
  @ApiProperty({ type: TimetableVersionViewLabelsDto })
  labels!: TimetableVersionViewLabelsDto;
  @ApiProperty({ type: [TimetableVersionCurrentSlotDto] })
  slots!: TimetableVersionCurrentSlotDto[];
  @ApiProperty({ type: TimetableVersionCurrentMetaDto })
  meta!: TimetableVersionCurrentMetaDto;
}
