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
  Matches,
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

  // exam_sessions.organization_id is a NOT-NULL FK but is NOT trusted from the
  // client — the service stamps it from the caller's tenant. Accepted-but-ignored
  // only so a payload carrying organization_id passes the global whitelist.
  @ApiPropertyOptional({
    description: 'Organization ID (ignored; resolved from tenant server-side)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  // exam_sessions.academic_year_id is a NOT-NULL FK with no default.
  @ApiProperty({ description: 'Academic year ID', format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({ description: 'Term ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({
    description: 'Exam type',
    example: 'midterm',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  exam_type?: string;

  // exam_sessions.start_date is a NOT-NULL Date with no default.
  @ApiProperty({ description: 'Start date', example: '2026-03-25' })
  @IsDateString()
  start_date!: string;

  // exam_sessions.end_date is a NOT-NULL Date with no default.
  @ApiProperty({ description: 'End date', example: '2026-04-05' })
  @IsDateString()
  end_date!: string;

  @ApiPropertyOptional({
    description: 'Status',
    example: 'scheduled',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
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

  @ApiPropertyOptional({ description: 'Status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

// ============ TIMETABLE ENTRIES ============

export class CreateExamTimetableEntryDto {
  @ApiProperty({ description: 'Exam session ID', format: 'uuid' })
  @IsUUID()
  exam_session_id!: string;

  // The following five columns are all NOT-NULL on exam_timetable_entries with
  // no default. They were modelled @IsOptional, so an omitted value slipped past
  // the ValidationPipe and 500'd at the DB (PrismaClientValidationError) instead
  // of returning a clean 400. (Finding 8)
  @ApiProperty({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ description: 'Exam date', example: '2026-03-28' })
  @IsDateString()
  exam_date!: string;

  // start_time / end_time map to @db.Time(6) columns; keep them as HH:MM strings
  // (the portal sends "08:00") and validate the shape rather than full ISO.
  @ApiProperty({ description: 'Start time (HH:MM)', example: '08:00' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'Start time must be a valid 24h HH:MM',
  })
  start_time!: string;

  @ApiProperty({ description: 'End time (HH:MM)', example: '10:00' })
  @IsString()
  @IsNotEmpty()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, {
    message: 'End time must be a valid 24h HH:MM',
  })
  end_time!: string;

  @ApiProperty({ description: 'Duration in minutes', example: 120 })
  @IsInt()
  @Min(1)
  // 24h domain cap; without an upper bound a value above int4 (2147483647)
  // passes @IsInt but 500s at Postgres (22003 numeric overflow). Mirrors the
  // capped sibling Int fields (RoomDto.capacity/rows/columns, R17-05).
  @Max(1440)
  duration_minutes!: number;

  @ApiPropertyOptional({ description: 'Venue', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  venue?: string;
}

// ============ SEATING ============

export class RoomDto {
  @ApiProperty({ description: 'Room name', example: 'Hall A', maxLength: 255 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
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
  // Caps at the invigilator_assignments.room VarChar(255) width so an oversized
  // value returns a clean 400 instead of a Postgres 22001 → unhandled 500.
  @MaxLength(255)
  room!: string;

  @ApiPropertyOptional({
    description: 'Role (chief, assistant, relief)',
    example: 'chief',
  })
  @IsOptional()
  @IsString()
  // Column is VarChar(50); cap here so a long role 400s rather than 500s.
  @MaxLength(50)
  role?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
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
