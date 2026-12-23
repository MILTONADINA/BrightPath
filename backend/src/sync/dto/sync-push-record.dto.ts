import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsISO8601,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { SyncAttendanceEntryDto } from './sync-push-attendance.dto';
import { SyncGradeClientIntent } from './sync-push-grade.dto';
import { IsCalendarDate } from '../../attendance/dto/is-calendar-date.validator';
import { IsReasonableDate } from '../../attendance/dto/is-reasonable-date.validator';

/**
 * Runtime body boundary shared by the dynamic `:table` sync routes.
 *
 * Every property accepted by any writable sync table is declared here so the
 * global ValidationPipe can whitelist the request before the route dispatches.
 * Fields are optional at this aggregate boundary because `:table` selects the
 * required shape. SyncUpsertService immediately validates the resulting object
 * again against the strict per-table DTO, including narrower status/length
 * rules. Server-owned fields such as tenant_id are absent and fail closed.
 */
export class SyncPushRecordDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  assessment_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_section_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  // Both are @db.Date columns (attendance_records.date, clinic_visits.visit_date):
  // a calendar day, never an instant. Mirrors the strict per-table DTOs that
  // SyncUpsertService applies after this aggregate boundary.
  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsCalendarDate()
  @IsReasonableDate()
  date?: string;

  @ApiPropertyOptional({ format: 'date' })
  @IsOptional()
  @IsCalendarDate()
  @IsReasonableDate()
  visit_date?: string;

  @ApiPropertyOptional({ example: '14:30' })
  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
  visit_time?: string;

  // A timestamptz instant: without an offset the server would read it in its
  // own timezone and store a different moment.
  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(Z|[+-]\d{2}:\d{2})$/, {
    message: 'round_time must carry an explicit UTC offset',
  })
  round_time?: string;

  @ApiPropertyOptional({
    enum: [
      'draft',
      'submitted',
      'approved',
      'observation',
      'discharged',
      'admitted',
      'referred',
      'clear',
      'issue',
    ],
  })
  @IsOptional()
  @IsIn([
    'draft',
    'submitted',
    'approved',
    'observation',
    'discharged',
    'admitted',
    'referred',
    'clear',
    'issue',
  ])
  status?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({ type: [SyncAttendanceEntryDto], maxItems: 500 })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => SyncAttendanceEntryDto)
  entries?: SyncAttendanceEntryDto[];

  @ApiPropertyOptional({ minimum: 0, maximum: 9999.99 })
  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999.99)
  marks_obtained?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 9999 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  max_marks?: number;

  @ApiPropertyOptional({ maxLength: 5 })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  letter_grade?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 2147483647 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  points?: number;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  remarks?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  complaint?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  diagnosis?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  treatment?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  prescription?: string;

  @ApiPropertyOptional({ minimum: 25, maximum: 45 })
  @IsOptional()
  @IsNumber()
  @Min(25)
  @Max(45)
  temperature?: number;

  @ApiPropertyOptional({ maxLength: 20 })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  blood_pressure?: string;

  @ApiPropertyOptional({ minimum: 0, maximum: 500 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(500)
  weight?: number;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  referred_to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  return_to_class?: boolean;

  @ApiPropertyOptional({ maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  checkpoint?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601()
  _base_updated_at?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  _version?: string;

  @ApiPropertyOptional({ enum: SyncGradeClientIntent })
  @IsOptional()
  @IsEnum(SyncGradeClientIntent)
  _client_intent?: SyncGradeClientIntent;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsISO8601()
  _client_created_at?: string;

  @ApiPropertyOptional({ maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  _tombstone_token?: string;
}

/**
 * BPB-API-REPLAY: the replay envelope (intent_id, base_versions) is bound by the
 * dispatch interceptor into the intent identity; it is never a record field, so
 * it is removed before the strict per-table DTO whitelist.
 */
export const SYNC_REPLAY_ENVELOPE_FIELDS: readonly string[] = [
  'intent_id',
  'base_versions',
];

/** Remove class-field placeholders before the strict table DTO whitelist. */
export function definedSyncPushPayload(
  dto: SyncPushRecordDto,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(dto).filter(
      ([key, value]) =>
        value !== undefined && !SYNC_REPLAY_ENVELOPE_FIELDS.includes(key),
    ),
  );
}
