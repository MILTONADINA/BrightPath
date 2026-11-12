import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  BadRequestException,
  ParseArrayPipe,
  type ArgumentMetadata,
} from '@nestjs/common';
import {
  ArrayMaxSize,
  IsArray,
  IsString,
  IsUUID,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsInt,
  IsDateString,
  Min,
  Max,
  MaxLength,
  Matches,
  validateSync,
} from 'class-validator';
import { plainToInstance, Type } from 'class-transformer';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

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

  // timetables.organization_id is a NOT-NULL FK but is NOT trusted from the
  // client — the service stamps it from the caller's tenant (mirrors the
  // activities/course-materials org-resolution pattern). Accepted-but-ignored
  // here only so the portal's existing payload (which sends organization_id)
  // passes the global whitelist instead of 400-ing.
  @ApiPropertyOptional({
    description: 'Organization ID (ignored; resolved from tenant server-side)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;

  // timetables.academic_year_id is a NOT-NULL FK with no default.
  @ApiProperty({ description: 'Academic year ID', format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiPropertyOptional({ description: 'Term ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  // timetables.type is a NOT-NULL VarChar(50) with no default.
  @ApiProperty({
    description: 'Timetable type',
    example: 'class',
    maxLength: 50,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  type!: string;

  // timetables.effective_from is a NOT-NULL Date with no default.
  @ApiProperty({ description: 'Effective from (date)', example: '2026-01-06' })
  @IsDateString()
  effective_from!: string;

  @ApiPropertyOptional({
    description: 'Effective to (date)',
    example: '2026-04-10',
  })
  @IsOptional()
  @IsDateString()
  effective_to?: string;

  @ApiPropertyOptional({
    description: 'Whether this timetable is active',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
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

  @ApiPropertyOptional({ description: 'Timetable type', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  type?: string;

  @ApiPropertyOptional({ description: 'Effective from (date)' })
  @IsOptional()
  @IsDateString()
  effective_from?: string;

  @ApiPropertyOptional({ description: 'Effective to (date)' })
  @IsOptional()
  @IsDateString()
  effective_to?: string;

  @ApiPropertyOptional({ description: 'Active status' })
  @IsOptional()
  @IsBoolean()
  is_active?: boolean;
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
    maxLength: 5,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  isActive?: string;
}

// ============ TIMETABLE ENTRIES ============

export class CreateTimetableEntryDto {
  @ApiProperty({ description: 'Timetable ID', format: 'uuid' })
  @IsUUID()
  timetable_id!: string;

  // REQUIRED: timetable_entries.class_section_id is a NOT-NULL @db.Uuid column
  // with no default. Marking it optional let the create/bulk paths POST a body
  // the DB then rejected with a PrismaClientValidationError 500 instead of a
  // clean 400. (R39-04)
  @ApiProperty({ description: 'Class section ID', format: 'uuid' })
  @IsUUID()
  class_section_id!: string;

  // REQUIRED: timetable_entries.subject_id is a NOT-NULL @db.Uuid column with no
  // default. Marking it optional let the create/bulk paths POST a body the DB
  // then rejected with a Prisma NOT-NULL violation 500 instead of a clean 400 —
  // the same class already fixed for class_section_id and period_number. (R39-04)
  @ApiProperty({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiPropertyOptional({ description: 'Teacher ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  teacher_id?: string;

  // REQUIRED: timetable_entries.period_number is a NOT-NULL Int column with no
  // default. The DTO previously omitted it entirely, so under the global
  // whitelist+forbidNonWhitelisted ValidationPipe a portal POST carrying
  // period_number 400'd, and even a stripped body could not satisfy the
  // NOT-NULL column. (R39-04)
  @ApiProperty({ description: 'Period number (1-based)', example: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  // INV-CONTRACT-007 / INV-VERIFY-013: period_number writes an int4 column;
  // bound the single and bulk routes before either transaction reaches SQL.
  @Max(100)
  period_number!: number;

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

  @ApiPropertyOptional({ description: 'Room/venue name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  room?: string;
}

/**
 * Hard cap on the number of timetable entries accepted by the bulk create
 * endpoint. A full multi-class weekly grid is the largest legitimate batch;
 * bounding the array bounds the single `createMany` fan-out (write-amplification
 * DoS up to the 10 MB body limit).
 */
export const MAX_BULK_TIMETABLE_ENTRIES = 1000;

/**
 * Internal validation envelope for the route's backwards-compatible top-level
 * array body. The pipe unwraps it again before the controller sees the value.
 */
export class BulkCreateTimetableEntriesDto {
  @IsArray()
  // A full multi-class school week fits within 1,000 rows. The cap prevents a
  // larger request from extending the parent FOR UPDATE lock until Prisma hits
  // P2028, blocking every other writer to the same timetable behind it.
  @ArrayMaxSize(MAX_BULK_TIMETABLE_ENTRIES, {
    message: `Bulk timetable payload exceeds the ${MAX_BULK_TIMETABLE_ENTRIES}-row limit`,
  })
  entries!: unknown[];
}

/**
 * Validation pipe for POST /timetables/entries/bulk.
 *
 * The body is a top-level array (`@Body() dtos: CreateTimetableEntryDto[]`),
 * which the global ValidationPipe SKIPS — NestJS treats the `Array` metatype as
 * a built-in and never runs class-validator on the elements. Without this pipe
 * the `day_of_week` enum + HH:MM time formats are unenforced, extra columns
 * (`id`, `created_at`, …) ride through the service's `{ ...e }` spread into
 * `createMany` (mass-assignment), and the array is uncapped (DoS). This pipe
 * restores the per-element contract the single-entry sibling already gets:
 *  - validates every element against {@link CreateTimetableEntryDto}
 *  - strips/rejects unknown fields (whitelist + forbidNonWhitelisted)
 *  - bounds the array to {@link MAX_BULK_TIMETABLE_ENTRIES}
 *
 * Kept as a top-level array (not wrapped in `{ items: [] }`) so existing portal
 * callers that POST a raw array stay compatible.
 */
export class BulkTimetableEntriesArrayPipe extends ParseArrayPipe {
  constructor() {
    super({
      items: CreateTimetableEntryDto,
      whitelist: true,
      forbidNonWhitelisted: true,
    });
  }

  async transform(
    value: unknown,
    metadata: ArgumentMetadata,
  ): Promise<CreateTimetableEntryDto[]> {
    if (Array.isArray(value)) {
      const sizeErrors = validateSync(
        plainToInstance(BulkCreateTimetableEntriesDto, { entries: value }),
      );
      const maxSizeMessage = sizeErrors[0]?.constraints?.arrayMaxSize;
      if (maxSizeMessage) {
        throw new BadRequestException(maxSizeMessage);
      }
    }
    return (await super.transform(
      value,
      metadata,
    )) as CreateTimetableEntryDto[];
  }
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

  @ApiPropertyOptional({ description: 'Room/venue name', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  room?: string;
}

export class TimetableEntriesQueryDto extends PaginationQueryDto {
  // These id filters are validated as plain strings (not @IsUUID) so the list
  // endpoint never hard-400s on an empty or malformed filter — e.g. the admin
  // Timetable Viewer's free-text "Enter class ID" input. The service applies a
  // filter only when its value is a valid UUID, otherwise it is ignored.
  @ApiPropertyOptional({
    description: 'Filter by timetable',
    format: 'uuid',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timetableId?: string;

  @ApiPropertyOptional({
    description: 'Filter by class section',
    format: 'uuid',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  classSectionId?: string;

  @ApiPropertyOptional({
    description: 'Filter by teacher',
    format: 'uuid',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  teacherId?: string;

  @ApiPropertyOptional({
    description: 'Filter by day of week',
    example: 'monday',
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MaxLength(20)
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

  @ApiProperty({ description: 'Day of week', example: 'monday', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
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

  @ApiProperty({ description: 'Day of week', example: 'monday', maxLength: 20 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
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

  @ApiProperty({ description: 'Day of week', example: 'monday', maxLength: 20 })
  @IsString()
  @MaxLength(20)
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
