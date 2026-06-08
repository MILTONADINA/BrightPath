import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  MaxLength,
  Matches,
} from 'class-validator';

// ============ TIMETABLE CRUD ============

export class CreateTimetableDto {
  @ApiProperty({
    description: 'Timetable name',
    example: 'Term 1 Timetable 2026',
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

  @ApiPropertyOptional({
    description: 'Whether this timetable is active',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateTimetableDto {
  @ApiPropertyOptional({ description: 'Timetable name' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ description: 'Academic year ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  academic_year_id?: string;

  @ApiPropertyOptional({ description: 'Term ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({ description: 'Active status' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;

  @ApiPropertyOptional({ description: 'Description' })
  @IsOptional()
  @IsString()
  description?: string;
}

export class TimetableQueryDto {
  @ApiPropertyOptional({
    description: 'Filter by academic year',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  academicYearId?: string;

  @ApiPropertyOptional({ description: 'Filter by term', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  termId?: string;

  @ApiPropertyOptional({
    description: 'Filter by active status',
    example: 'true',
  })
  @IsOptional()
  @IsString()
  isActive?: string;
}

// ============ TIMETABLE ENTRIES ============

export class CreateTimetableEntryDto {
  @ApiProperty({ description: 'Timetable ID', format: 'uuid' })
  @IsUUID()
  timetable_id!: string;

  @ApiPropertyOptional({ description: 'Class section ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_section_id?: string;

  @ApiPropertyOptional({ description: 'Subject ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Teacher ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  teacher_id?: string;

  @ApiProperty({
    description: 'Day of week',
    enum: [
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
      'sunday',
    ],
  })
  @IsEnum([
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
  ])
  day_of_week!: string;

  @ApiProperty({ description: 'Start time (HH:MM)', example: '08:00' })
  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'Start time must be in HH:MM format' })
  start_time!: string;

  @ApiProperty({ description: 'End time (HH:MM)', example: '08:40' })
  @IsString()
  @Matches(/^\d{2}:\d{2}$/, { message: 'End time must be in HH:MM format' })
  end_time!: string;

  @ApiPropertyOptional({ description: 'Room/venue name' })
  @IsOptional()
  @IsString()
  room?: string;
}

export class UpdateTimetableEntryDto {
  @ApiPropertyOptional({ description: 'Subject ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Teacher ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  teacher_id?: string;

  @ApiPropertyOptional({ description: 'Day of week' })
  @IsOptional()
  @IsEnum([
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
    'sunday',
  ])
  day_of_week?: string;

  @ApiPropertyOptional({ description: 'Start time (HH:MM)' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  start_time?: string;

  @ApiPropertyOptional({ description: 'End time (HH:MM)' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  end_time?: string;

  @ApiPropertyOptional({ description: 'Room/venue name' })
  @IsOptional()
  @IsString()
  room?: string;
}

export class TimetableEntriesQueryDto {
  // These id filters are validated as plain strings (not @IsUUID) so the list
  // endpoint never hard-400s on an empty or malformed filter — e.g. the admin
  // Timetable Viewer's free-text "Enter class ID" input. The service applies a
  // filter only when its value is a valid UUID, otherwise it is ignored.
  @ApiPropertyOptional({ description: 'Filter by timetable', format: 'uuid' })
  @IsOptional()
  @IsString()
  timetableId?: string;

  @ApiPropertyOptional({
    description: 'Filter by class section',
    format: 'uuid',
  })
  @IsOptional()
  @IsString()
  classSectionId?: string;

  @ApiPropertyOptional({ description: 'Filter by teacher', format: 'uuid' })
  @IsOptional()
  @IsString()
  teacherId?: string;

  @ApiPropertyOptional({
    description: 'Filter by day of week',
    example: 'monday',
  })
  @IsOptional()
  @IsString()
  dayOfWeek?: string;
}

// ============ CONFLICTS & ASSIGNMENT ============

export class CheckConflictDto {
  @ApiPropertyOptional({ description: 'Class section ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  classSectionId?: string;

  @ApiPropertyOptional({ description: 'Teacher ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  teacherId?: string;

  @ApiProperty({ description: 'Day of week', example: 'monday' })
  @IsString()
  @IsNotEmpty()
  dayOfWeek!: string;

  @ApiProperty({ description: 'Start time (HH:MM)', example: '08:00' })
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  startTime!: string;

  @ApiProperty({ description: 'End time (HH:MM)', example: '08:40' })
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  endTime!: string;

  @ApiPropertyOptional({
    description: 'Exclude this entry from conflict check (for updates)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  excludeEntryId?: string;
}

export class CheckSlotConflictsDto {
  @ApiProperty({ description: 'Class section ID', format: 'uuid' })
  @IsUUID()
  class_section_id!: string;

  @ApiProperty({ description: 'Day of week', example: 'monday' })
  @IsString()
  @IsNotEmpty()
  day_of_week!: string;

  @ApiProperty({ description: 'Start time (HH:MM)', example: '08:00' })
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  start_time!: string;

  @ApiProperty({ description: 'End time (HH:MM)', example: '08:40' })
  @IsString()
  @Matches(/^\d{2}:\d{2}$/)
  end_time!: string;

  @ApiPropertyOptional({ description: 'Teacher ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  teacher_id?: string;

  @ApiPropertyOptional({ description: 'Exclude entry ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  excludeEntryId?: string;
}

export class AvailableSlotsQueryDto {
  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  classId!: string;

  @ApiProperty({ description: 'Teacher ID', format: 'uuid' })
  @IsUUID()
  teacherId!: string;

  @ApiProperty({ description: 'Day of week', example: 'monday' })
  @IsString()
  dayOfWeek!: string;
}

export class AssignTeacherDto {
  @ApiProperty({ description: 'Teacher user ID', format: 'uuid' })
  @IsUUID()
  userId!: string;

  @ApiProperty({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  subjectId!: string;

  @ApiProperty({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  classId!: string;

  @ApiPropertyOptional({
    description: 'Timetable ID (if targeting specific timetable)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  timetableId?: string;
}
