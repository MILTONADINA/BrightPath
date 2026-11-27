import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsDateString,
  IsEnum,
  IsObject,
  IsArray,
  IsInt,
  IsUUID,
  Min,
  Max,
  MaxLength,
  ValidateNested,
  IsNotEmpty,
  IsBoolean,
  ArrayMaxSize,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

// ============ EVENTS ============

/**
 * R40-01: the canonical calendar event-type allowlist. event_type is a free
 * string column (the service writes it raw), but the DTO enum was narrower than
 * the portal's create dialog — which DEFAULTS to 'custom' and also offers
 * term_start/term_end/sports/cultural/assembly — so the default create flow
 * 400'd under the global forbidNonWhitelisted ValidationPipe. This allowlist is
 * the union of every type the UI offers; widen it here (and ONLY here) when the
 * portal adds a new event-type option.
 */
export const CALENDAR_EVENT_TYPES = [
  'academic',
  'holiday',
  'exam',
  'event',
  'meeting',
  'term_start',
  'term_end',
  'sports',
  'cultural',
  'custom',
  'assembly',
] as const;
export type CalendarEventType = (typeof CALENDAR_EVENT_TYPES)[number];
export const CALENDAR_MEETING_PLATFORMS = [
  'google_meet',
  'zoom',
  'teams',
  'other',
] as const;
export type CalendarMeetingPlatform =
  (typeof CALENDAR_MEETING_PLATFORMS)[number];

export class CreateCalendarEventDto {
  @ApiProperty({ description: 'Event title', example: 'Staff Meeting' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({ description: 'Event description' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiProperty({
    description: 'Start date/time',
    example: '2026-03-25T09:00:00Z',
  })
  @IsDateString()
  startDate!: string;

  @ApiProperty({
    description: 'End date/time',
    example: '2026-03-25T10:00:00Z',
  })
  @IsDateString()
  endDate!: string;

  @ApiPropertyOptional({
    description: 'Event type',
    enum: CALENDAR_EVENT_TYPES,
  })
  @IsOptional()
  @IsEnum(CALENDAR_EVENT_TYPES)
  type?: CalendarEventType;

  @ApiPropertyOptional({
    description: 'Is this an all-day event',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  allDay?: boolean;

  @ApiPropertyOptional({ description: 'Event location' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Additional metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({ enum: CALENDAR_MEETING_PLATFORMS })
  @IsOptional()
  @IsEnum(CALENDAR_MEETING_PLATFORMS)
  meetingPlatform?: CalendarMeetingPlatform;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  syncToCalendar?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  reminderEnabled?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 168, default: 24 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  reminderHoursBefore?: number;
}

export class UpdateCalendarEventDto {
  @ApiPropertyOptional({ description: 'Event title' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  // R22-01: mirror the create-DTO bounds — an update must not be a bypass for
  // the constraints enforced on create (oversized payload into DB + iCal export).
  @ApiPropertyOptional({ description: 'Event description' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Start date/time' })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'End date/time' })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  // R22-01: restrict to the same allowlist the create DTO enforces — a bare
  // @IsString let an update write an arbitrary event type the UI cannot render.
  // R40-01: that allowlist is now the full CALENDAR_EVENT_TYPES set the UI offers.
  @ApiPropertyOptional({
    description: 'Event type',
    enum: CALENDAR_EVENT_TYPES,
  })
  @IsOptional()
  @IsEnum(CALENDAR_EVENT_TYPES)
  type?: CalendarEventType;

  @ApiPropertyOptional({ description: 'Is this an all-day event' })
  @IsOptional()
  @IsBoolean()
  allDay?: boolean;

  // R22-01: mirror the create-DTO 200-char cap on location.
  @ApiPropertyOptional({ description: 'Event location' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string;

  @ApiPropertyOptional({ description: 'Additional metadata' })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiPropertyOptional({ enum: CALENDAR_MEETING_PLATFORMS })
  @IsOptional()
  @IsEnum(CALENDAR_MEETING_PLATFORMS)
  meetingPlatform?: CalendarMeetingPlatform;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  syncToCalendar?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  reminderEnabled?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 168 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  reminderHoursBefore?: number;
}

export class CalendarEventsQueryDto {
  @ApiPropertyOptional({
    description: 'Start of date range',
    example: '2026-03-01',
  })
  @IsOptional()
  @IsDateString()
  startDate?: string;

  @ApiPropertyOptional({
    description: 'End of date range',
    example: '2026-03-31',
  })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiPropertyOptional({
    description: 'Filter by event type',
    enum: CALENDAR_EVENT_TYPES,
  })
  @IsOptional()
  @IsEnum(CALENDAR_EVENT_TYPES)
  type?: CalendarEventType;
}

export class UpcomingEventsQueryDto {
  @ApiPropertyOptional({
    description: 'Max number of upcoming events',
    default: 10,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  // R75: bound the page size per CLAUDE.md ("paginate ALL list endpoints, max
  // 100 per page"). The service already slices a take:200 read, so an oversized
  // limit was silently truncated instead of rejected — the API advertised no cap.
  @Max(100)
  @Transform(({ value }) => parseInt(String(value), 10))
  limit?: number;
}

// ============ ACADEMIC YEAR ============

export class AcademicYearTermDto {
  @ApiProperty({ description: 'Term name', example: 'Term 1' })
  @IsString()
  @IsNotEmpty()
  // R13-03: this string is written verbatim as the event title/description and
  // into the iCal export — bound it so one element cannot carry an oversized
  // payload (10mb body) into the DB and the exporter.
  @MaxLength(200)
  name!: string;

  @ApiProperty({ description: 'Term start date', example: '2026-01-15' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ description: 'Term end date', example: '2026-04-10' })
  @IsDateString()
  endDate!: string;
}

export class CreateAcademicYearCalendarDto {
  @ApiProperty({
    description: 'Academic year name',
    example: '2026-2027',
    maxLength: 100,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiProperty({
    description: 'Academic year start date',
    example: '2026-01-15',
  })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ description: 'Academic year end date', example: '2026-12-10' })
  @IsDateString()
  endDate!: string;

  @ApiPropertyOptional({
    description: 'Terms within the academic year',
    type: [AcademicYearTermDto],
    maxItems: 20,
  })
  @IsOptional()
  @IsArray()
  // R13-03: the service runs one awaited DB insert per element with no cap; a
  // 10mb body of ~55-byte term objects is ~180k sequential writes that pin a
  // serverless instance + DB connection. An academic year has a handful of
  // terms — cap at 20 (mirrors the bulk-import @ArrayMaxSize pattern).
  @ArrayMaxSize(20, { message: 'terms cannot exceed 20 per academic year' })
  @ValidateNested({ each: true })
  @Type(() => AcademicYearTermDto)
  terms?: AcademicYearTermDto[];
}

// ============ CONFLICTS ============

export class CheckConflictsDto {
  @ApiProperty({
    description: 'Check start date/time',
    example: '2026-03-25T09:00:00Z',
  })
  @IsDateString()
  startDate!: string;

  @ApiProperty({
    description: 'Check end date/time',
    example: '2026-03-25T10:00:00Z',
  })
  @IsDateString()
  endDate!: string;

  @ApiProperty({
    description: 'User/attendee IDs to check for conflicts',
    type: [String],
    maxItems: 200,
  })
  @IsArray()
  // R13-03 (sibling sweep): bound the attendee list so the in-memory conflict
  // scan (events × attendees) cannot be driven by an unbounded body array.
  @ArrayMaxSize(200, { message: 'attendees cannot exceed 200 per check' })
  @IsUUID('4', { each: true })
  attendees!: string[];
}

// ============ EXPORT ============

export class ExportCalendarQueryDto {
  @ApiProperty({ description: 'Export start date', example: '2026-01-01' })
  @IsDateString()
  startDate!: string;

  @ApiProperty({ description: 'Export end date', example: '2026-12-31' })
  @IsDateString()
  endDate!: string;
}
