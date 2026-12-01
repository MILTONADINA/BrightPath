import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsInt,
  Min,
  Max,
  IsUUID,
  IsDateString,
  IsString,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { IsReasonableDate } from './is-reasonable-date.validator';

/** Query params for GET /attendance/sessions (the directory list). */
export class AttendanceSessionsQueryDto {
  @ApiPropertyOptional({
    description: 'Maximum number of sessions to return (default 20, max 100)',
    example: 20,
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
      'Continuation cursor: the meta.nextCursor of the previous page (a session id)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  after?: string;
}

/**
 * Body for POST /attendance/sessions. A session maps to an attendance_records
 * row; class_section_id is resolved to its underlying classes.id server-side.
 * course_id/session_type are accepted for the portal contract but are not
 * persisted (attendance_records has no such columns) — kept whitelisted so the
 * global forbidNonWhitelisted pipe does not 400 the portal payload.
 */
export class CreateAttendanceSessionDto {
  @ApiProperty({ description: 'Class section ID', format: 'uuid' })
  @IsUUID()
  class_section_id!: string;

  @ApiPropertyOptional({
    type: String,
    description: 'Course ID (accepted, not persisted)',
    format: 'uuid',
    nullable: true,
  })
  @IsOptional()
  @IsUUID()
  course_id?: string | null;

  @ApiProperty({
    description: 'Session date (within last 2 years, not future)',
    example: '2026-03-20',
  })
  @IsDateString()
  // A session (and its attendance) must never be created for a future day.
  @IsReasonableDate()
  date!: string;

  @ApiPropertyOptional({
    description: 'Session type label (accepted, not persisted)',
    example: 'morning',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  session_type?: string;
}
