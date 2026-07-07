import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsInt,
  IsNumber,
  IsDateString,
  Matches,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/**
 * DTOs for the TERM-scoped exam timetable slots (/exams/timetable/slots) and
 * practice-test results (/exams/practice-tests/results). Distinct from the
 * session-scoped K-12 exam timetable. Field names mirror the portal payloads.
 */

// ---- Exam timetable slots ----
export class CreateExamSlotDto {
  @ApiProperty({ description: 'Academic term', format: 'uuid' })
  @IsUUID()
  term_id!: string;

  @ApiProperty({ description: 'Course', format: 'uuid' })
  @IsUUID()
  course_id!: string;

  @ApiProperty({ description: 'Exam date (YYYY-MM-DD)' })
  @IsDateString()
  exam_date!: string;

  @ApiProperty({ description: 'Start time (HH:mm)', example: '09:00' })
  @Matches(TIME_REGEX, { message: 'start_time must be HH:mm or HH:mm:ss' })
  start_time!: string;

  @ApiProperty({ description: 'End time (HH:mm)', example: '11:00' })
  @Matches(TIME_REGEX, { message: 'end_time must be HH:mm or HH:mm:ss' })
  end_time!: string;

  @ApiPropertyOptional({ description: 'Venue label' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  venue?: string;

  @ApiPropertyOptional({
    description: 'Invigilator staff member',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  invigilator_id?: string;
}

export class UpdateExamSlotDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_id?: string;

  @ApiPropertyOptional({ description: 'Exam date (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  exam_date?: string;

  @ApiPropertyOptional({ description: 'Start time (HH:mm)' })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'start_time must be HH:mm or HH:mm:ss' })
  start_time?: string;

  @ApiPropertyOptional({ description: 'End time (HH:mm)' })
  @IsOptional()
  @Matches(TIME_REGEX, { message: 'end_time must be HH:mm or HH:mm:ss' })
  end_time?: string;

  @ApiPropertyOptional({ description: 'Venue label' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  venue?: string;

  @ApiPropertyOptional({
    description: 'Invigilator staff member',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  invigilator_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;
}

export class ListExamSlotsQueryDto {
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;
}

// ---- Practice test modules (list) ----
export class ListPracticeTestsQueryDto {
  @ApiProperty({ description: 'Practice exam type', example: 'KCPE' })
  @IsString()
  @MaxLength(100)
  examType!: string;

  @ApiPropertyOptional({ description: 'Filter by subject' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  subject?: string;
}

// ---- Practice test results ----
export class SubmitPracticeTestResultDto {
  @ApiProperty({ description: 'Practice exam type', example: 'kcse' })
  @IsString()
  @MaxLength(100)
  examType!: string;

  @ApiProperty({ description: 'Student', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiPropertyOptional({ description: 'Module / test id', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  moduleId?: string;

  @ApiProperty({ description: 'Score (0-100)', example: 85 })
  @IsNumber()
  @Min(0)
  @Max(100)
  score!: number;

  @ApiPropertyOptional({ description: 'Time spent in minutes', example: 30 })
  @IsOptional()
  @IsInt()
  @Min(0)
  // Cap so an out-of-int4-range value 400s instead of overflowing the
  // time_spent_minutes int4 column → 500 (same class as exam duration_minutes).
  @Max(100_000)
  timeSpentMinutes?: number;
}
