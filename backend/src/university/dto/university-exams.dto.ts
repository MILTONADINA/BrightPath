import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  IsNotEmpty,
  IsBoolean,
  IsDateString,
  Matches,
  Min,
  Max,
  MaxLength,
} from 'class-validator';
import { EXAM_MODES } from '../university-exam-mode.helper';

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/**
 * DTOs for the tertiary (university/college) exam subsystem.
 * Field names mirror the portal tertiary-exams.ts payloads exactly so the
 * {success,data} envelope returns shapes the portal already consumes.
 */

// ---- Exam periods (POST /university/exams/periods) ----
export class CreateExamPeriodDto {
  @ApiProperty({
    description: 'Semester this period belongs to',
    format: 'uuid',
  })
  @IsUUID()
  semester_id!: string;

  @ApiProperty({ description: 'Period name', example: 'End of Semester 1' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiProperty({ description: 'Start date (YYYY-MM-DD)' })
  @IsDateString()
  start_date!: string;

  @ApiProperty({ description: 'End date (YYYY-MM-DD)' })
  @IsDateString()
  end_date!: string;

  @ApiPropertyOptional({
    description:
      'Lifecycle status on create; only draft (or legacy planned) is accepted and stored as draft',
    example: 'draft',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({
    description: 'Registration window opens (absolute instant, ISO 8601)',
  })
  @IsOptional()
  @IsDateString()
  window_opens_at?: string;

  @ApiPropertyOptional({
    description: 'Registration window closes (absolute instant, ISO 8601)',
  })
  @IsOptional()
  @IsDateString()
  window_closes_at?: string;

  @ApiPropertyOptional({ description: 'Opening instant is inside the window' })
  @IsOptional()
  @IsBoolean()
  window_start_inclusive?: boolean;

  @ApiPropertyOptional({ description: 'Closing instant is inside the window' })
  @IsOptional()
  @IsBoolean()
  window_end_inclusive?: boolean;
}

// ---- Exam registrations ----
export class ListExamRegistrationsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  examPeriodId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;
}

export class CreateExamRegistrationDto {
  @ApiProperty({ description: 'Exam period', format: 'uuid' })
  @IsUUID()
  exam_period_id!: string;

  @ApiProperty({ description: 'Course registration', format: 'uuid' })
  @IsUUID()
  course_registration_id!: string;

  @ApiPropertyOptional({ description: 'Student', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  student_id?: string;

  @ApiPropertyOptional({
    maximum: 2147483647,
    description:
      'Exam period version the caller read; a different current version is refused with 409',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2147483647)
  expected_period_version?: number;
}

// ---- Exam timetable ----
export class CreateExamTimetableDto {
  @ApiProperty({ description: 'Exam period', format: 'uuid' })
  @IsUUID()
  exam_period_id!: string;

  @ApiProperty({ description: 'Course offering', format: 'uuid' })
  @IsUUID()
  course_offering_id!: string;

  @ApiPropertyOptional({ description: 'Exam venue', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  exam_venue_id?: string;

  @ApiPropertyOptional({
    description:
      'Assessment component (FR-008); omit for a legacy single-row slot',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  component_id?: string;

  @ApiPropertyOptional({
    description: 'Examination mode (FR-001); omitted means written',
    enum: EXAM_MODES,
  })
  @IsOptional()
  @IsIn(EXAM_MODES)
  exam_mode?: (typeof EXAM_MODES)[number];

  @ApiProperty({ description: 'Exam date (YYYY-MM-DD)' })
  @IsDateString()
  exam_date!: string;

  @ApiProperty({ description: 'Start time (HH:mm)', example: '09:00' })
  @Matches(TIME_REGEX, { message: 'start_time must be HH:mm or HH:mm:ss' })
  start_time!: string;

  @ApiProperty({ description: 'End time (HH:mm)', example: '11:00' })
  @Matches(TIME_REGEX, { message: 'end_time must be HH:mm or HH:mm:ss' })
  end_time!: string;
}

// ---- Exam venues ----
export class CreateExamVenueDto {
  @ApiProperty({ description: 'Venue name', example: 'Main Hall' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  venue_name!: string;

  @ApiProperty({ description: 'Seating capacity', example: 200 })
  @IsInt()
  @Min(1)
  @Max(100000)
  capacity!: number;

  @ApiPropertyOptional({ description: 'Location', example: 'Block C' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ description: 'Active flag', example: true })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
}

// ---- Invigilators ----
export class AssignTertiaryInvigilatorDto {
  @ApiProperty({ description: 'Tertiary exam timetable slot', format: 'uuid' })
  @IsUUID()
  tertiary_exam_timetable_id!: string;

  @ApiProperty({ description: 'Staff member', format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiPropertyOptional({ description: 'Exam venue', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  exam_venue_id?: string;
}
