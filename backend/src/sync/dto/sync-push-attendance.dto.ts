import {
  IsUUID,
  IsString,
  IsOptional,
  IsISO8601,
  MaxLength,
  IsIn,
  IsArray,
  ValidateNested,
  ArrayMaxSize,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsReasonableDate } from '../../attendance/dto/is-reasonable-date.validator';
import { IsCalendarDate } from '../../attendance/dto/is-calendar-date.validator';
import { ATTENDANCE_RECORD_CALLER_STATUSES } from '../../attendance/attendance-record-status';

/** One student's mark within an offline attendance submission. */
export class SyncAttendanceEntryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ enum: ['present', 'absent', 'late', 'excused'] })
  @IsIn(['present', 'absent', 'late', 'excused'])
  status!: string;
}

/**
 * Field-whitelisted sync-push payload for `attendance_records`. Only the
 * columns an offline client may set are present; tenant_id, marked_by,
 * marked_at, created_at and updated_at are ALWAYS derived server-side (never
 * trusted from the client) — preventing mass-assignment. Validated with
 * forbidNonWhitelisted inside SyncUpsertService.
 */
export class SyncPushAttendanceDto {
  @ApiProperty({ format: 'uuid', description: 'Client-generated record UUID' })
  @IsUUID()
  id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  class_id!: string;

  @ApiProperty({ description: 'Attendance date (YYYY-MM-DD)' })
  // @db.Date column: only a calendar day, never an instant with an offset,
  // inside the same sanity window as the REST write DTOs (IsReasonableDate).
  @IsCalendarDate()
  @IsReasonableDate()
  date!: string;

  // 'completed' is system-set by the bulk-mark path (attendance-record-status.ts).
  @ApiPropertyOptional({ enum: [...ATTENDANCE_RECORD_CALLER_STATUSES] })
  @IsOptional()
  @IsIn([...ATTENDANCE_RECORD_CALLER_STATUSES])
  status?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({
    type: [SyncAttendanceEntryDto],
    description:
      'Per-student present/absent marks. Each is upserted into ' +
      'attendance_entries keyed on (record, student) so an offline submission ' +
      'round-trips the full roster — not just the parent record.',
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => SyncAttendanceEntryDto)
  entries?: SyncAttendanceEntryDto[];

  @ApiPropertyOptional({
    description:
      "Client's last-known server updated_at; when present, enables stale-write (409) conflict detection (ISO8601)",
  })
  @IsOptional()
  @IsISO8601()
  _base_updated_at?: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  _version?: string;
}
