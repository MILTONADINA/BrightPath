import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsArray,
  IsInt,
  IsDateString,
  IsNotEmpty,
  Min,
  Max,
  MaxLength,
  ArrayMinSize,
  ArrayMaxSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// ============ EXAM SESSIONS ============

export class CreateExamSessionDto {
  @ApiProperty({
    description: 'Session name',
    example: 'Mid-Term Exams March 2026',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ description: 'Academic year ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ description: 'Term ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({ description: 'Start date', example: '2026-03-25' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'End date', example: '2026-04-05' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Status', example: 'scheduled' })
  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateExamSessionDto {
  @ApiPropertyOptional({ description: 'Session name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ description: 'Start date' })
  @IsOptional()
  @IsDateString()
  start_date?: string;

  @ApiPropertyOptional({ description: 'End date' })
  @IsOptional()
  @IsDateString()
  end_date?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  status?: string;
}

// ============ TIMETABLE ENTRIES ============

export class CreateExamTimetableEntryDto {
  @ApiProperty({ description: 'Exam session ID', format: 'uuid' })
  @IsUUID()
  exam_session_id!: string;

  @ApiPropertyOptional({ description: 'Subject ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Exam date', example: '2026-03-28' })
  @IsOptional()
  @IsDateString()
  exam_date?: string;

  @ApiPropertyOptional({ description: 'Start time', example: '08:00' })
  @IsOptional()
  @IsString()
  start_time?: string;

  @ApiPropertyOptional({ description: 'End time', example: '10:00' })
  @IsOptional()
  @IsString()
  end_time?: string;

  @ApiPropertyOptional({ description: 'Duration in minutes' })
  @IsOptional()
  @IsInt()
  duration_minutes?: number;

  @ApiPropertyOptional({ description: 'Venue' })
  @IsOptional()
  @IsString()
  venue?: string;
}

// ============ SEATING ============

export class RoomDto {
  @ApiProperty({ description: 'Room name', example: 'Hall A' })
  @IsString()
  @IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Room capacity', example: 40 })
  @IsInt()
  @Min(1)
  @Max(100_000)
  capacity!: number;

  @ApiProperty({ description: 'Number of rows', example: 8 })
  @IsInt()
  @Min(1)
  @Max(1000)
  rows!: number;

  @ApiProperty({ description: 'Number of columns', example: 5 })
  @IsInt()
  @Min(1)
  @Max(1000)
  columns!: number;
}

export class GenerateSeatingDto {
  @ApiProperty({ description: 'Exam timetable entry ID', format: 'uuid' })
  @IsUUID()
  exam_timetable_entry_id!: string;

  @ApiProperty({
    description: 'Student IDs to seat (1–2000)',
    type: [String],
  })
  @IsArray()
  // R17-05: bound the array so it cannot be fed unbounded into the Prisma
  // `id: { in: [...] }` lookup / `take: student_ids.length` in
  // exams-seating.service — mirrors the @ArrayMaxSize caps applied to the
  // sibling unbounded arrays (broadcast filter_ids, calendar attendees, event
  // attendees, transport stops) in prior rounds. 2000 covers the largest
  // realistic single-sitting cohort.
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @IsUUID('4', { each: true })
  student_ids!: string[];

  @ApiProperty({
    description: 'Rooms to allocate students to (1–500)',
    type: [RoomDto],
  })
  @IsArray()
  // R17-05: bound the per-room validation/allocation fan-out as well.
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => RoomDto)
  rooms!: RoomDto[];
}

// ============ INVIGILATORS ============

export class AssignInvigilatorDto {
  @ApiProperty({ description: 'Exam timetable entry ID', format: 'uuid' })
  @IsUUID()
  exam_timetable_entry_id!: string;

  @ApiProperty({ description: 'Staff member ID', format: 'uuid' })
  @IsUUID()
  staff_id!: string;

  @ApiProperty({ description: 'Room assignment', example: 'Hall A' })
  @IsString()
  @IsNotEmpty()
  room!: string;

  @ApiPropertyOptional({
    description: 'Role (chief, assistant, relief)',
    example: 'chief',
  })
  @IsOptional()
  @IsString()
  role?: string;

  @ApiPropertyOptional({ description: 'Additional notes' })
  @IsOptional()
  @IsString()
  notes?: string;
}

// ============ REPORTS ============

export class GeneratePdfReportDto {
  @ApiProperty({ description: 'Term ID', format: 'uuid' })
  @IsUUID()
  term_id!: string;

  @ApiPropertyOptional({
    description: 'Class ID (optional filter)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({
    description: 'Course/subject ID (optional filter)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  course_id?: string;
}

// ============ QUERY DTOs ============

export class ExamSessionsQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by academic year',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;
}

export class ExamReportStatsQueryDto {
  @ApiProperty({ description: 'Term ID', format: 'uuid' })
  @IsUUID()
  term_id!: string;

  @ApiPropertyOptional({ description: 'Class ID filter', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiPropertyOptional({ description: 'Subject ID filter', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;
}

export class CompletenessQueryDto {
  @ApiProperty({ description: 'Term ID', format: 'uuid' })
  @IsUUID()
  term_id!: string;
}

export class MissingGradesQueryDto {
  @ApiProperty({ description: 'Assessment ID', format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiProperty({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ description: 'Class section ID', format: 'uuid' })
  @IsUUID()
  class_section_id!: string;
}
