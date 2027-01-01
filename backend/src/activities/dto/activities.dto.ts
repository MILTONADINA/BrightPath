import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  IsNumber,
  IsArray,
  ArrayMaxSize,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  Min,
  Max,
  MaxLength,
  ValidateNested,
  IsInt,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { queryInt } from '../../common/dto/query-int.transform';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

// Upper bound for a single house-points award/deduct. The @Min(1) author
// clearly intended a paired cap; without it a teacher can award 1e308 points
// and corrupt the leaderboard groupBy/sum. 10,000 per award is generous for a
// single academic/sports/discipline event.
const HOUSE_POINTS_MAX = 10_000;

// ============ ACTIVITIES ============

// R51-02: fields mirror the real extra_curricular_activities columns + the
// portal create forms. organization_id is derived server-side (required NOT-NULL
// FK); max_participants maps to the max_members column. The old name/category/
// patron_id/schedule/venue names diverged from the schema and 400'd/500'd every
// create.
export class CreateActivityDto {
  @ApiProperty({ description: 'Activity name', example: 'Chess Club' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  activity_name!: string;

  @ApiProperty({ description: 'Activity type/category', example: 'clubs' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  activity_type!: string;

  @ApiPropertyOptional({ description: 'Activity description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Coordinator (staff) ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  coordinator_id?: string;

  @ApiPropertyOptional({
    description: 'Meeting schedule',
    example: 'Tue 4-5pm',
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  meeting_schedule?: string;

  @ApiPropertyOptional({ description: 'Location/venue', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ description: 'Max members', minimum: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100_000, { message: 'max_participants cannot exceed 100,000' })
  max_participants?: number;

  @ApiPropertyOptional({ description: 'Status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

// R68-02: the PATCH update DTO must use the SAME real extra_curricular_activities
// column names as CreateActivityDto (fixed in R51). The old name/category/
// max_participants names were NOT columns, so the controller's raw-pass to
// Prisma.update threw `Unknown argument 'name'` (500) and every activity edit
// was broken — the R51 create-side fix was never mirrored to update.
export class UpdateActivityDto {
  @ApiPropertyOptional({ description: 'Activity name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  activity_name?: string;

  @ApiPropertyOptional({ description: 'Activity type/category' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  activity_type?: string;

  @ApiPropertyOptional({ description: 'Description', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Coordinator (staff) ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  coordinator_id?: string;

  @ApiPropertyOptional({ description: 'Meeting schedule' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  meeting_schedule?: string;

  @ApiPropertyOptional({ description: 'Location/venue' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({ description: 'Status' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Max members', minimum: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100_000, { message: 'max_members cannot exceed 100,000' })
  max_members?: number;
}

// Extends PaginationQueryDto so page/limit/after/before/sort are whitelisted on
// the SAME DTO. The handler must bind a single @Query() — two @Query() DTOs with
// forbidNonWhitelisted make each reject the other's params (e.g. PaginationQueryDto
// rejected category/status/search → 400 on every filtered list). Mirrors the
// already-fixed AttendanceRecordsQueryDto pattern.
export class ActivitiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by category', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ description: 'Filter by status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({ description: 'Search by name', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  search?: string;
}

// ============ PARTICIPATION ============

export class EnrollStudentDto {
  @ApiProperty({ description: 'Student ID to enroll', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiPropertyOptional({
    maxLength: 100,
    description: 'Role within the activity',
    example: 'member',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  role?: string;
}

export class UpdateParticipationDto {
  @ApiPropertyOptional({ description: 'Updated role', maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  role?: string;

  @ApiPropertyOptional({ description: 'Updated status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

export class ParticipationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by activity', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  activityId?: string;

  @ApiPropertyOptional({ description: 'Filter by student', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Filter by status', maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;

  @ApiPropertyOptional({
    description: 'Search participants by name or admission number',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}

// ============ SESSIONS ============

// The portal speaks a friendlier session vocabulary (start_time/end_time/notes/
// status) that does NOT match the activity_sessions columns (session_time,
// duration_minutes, description, outcome, location). These DTOs keep the wire
// names so forbidNonWhitelisted does not 400 the portal payload, and the
// sessions service maps them to real columns (mirroring the R51 createActivity
// realignment): start_time→session_time (@db.Time), end_time+start_time→
// duration_minutes, notes→description, status→outcome, location→location. A raw
// `{...dto}` spread into prisma.activity_sessions.create previously threw
// PrismaClientValidationError ("Unknown argument start_time") → unhandled 500.
export class CreateSessionDto {
  @ApiProperty({ description: 'Session date', example: '2026-03-25' })
  @IsDateString()
  session_date!: string;

  @ApiPropertyOptional({
    maxLength: 8,
    description: 'Start time (HH:mm) → session_time column',
    example: '14:00',
  })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  start_time?: string;

  @ApiPropertyOptional({
    maxLength: 8,
    description: 'End time (HH:mm) → folded into duration_minutes',
    example: '15:30',
  })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  end_time?: string;

  @ApiPropertyOptional({ description: 'Location/venue', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({
    description: 'Session notes → description column',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Status → outcome column',
    enum: ['scheduled', 'completed', 'cancelled'],
  })
  @IsOptional()
  @IsEnum(['scheduled', 'completed', 'cancelled'])
  status?: string;
}

export class UpdateSessionDto {
  @ApiPropertyOptional({ description: 'Session date' })
  @IsOptional()
  @IsDateString()
  session_date?: string;

  @ApiPropertyOptional({
    description: 'Start time (HH:mm) → session_time',
    maxLength: 8,
  })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  start_time?: string;

  @ApiPropertyOptional({
    description: 'End time (HH:mm) → duration_minutes',
    maxLength: 8,
  })
  @IsOptional()
  @IsString()
  @MaxLength(8)
  end_time?: string;

  @ApiPropertyOptional({ description: 'Location/venue', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiPropertyOptional({
    description: 'Notes → description column',
    maxLength: 2000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Status → outcome column',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  status?: string;
}

export class CancelSessionDto {
  @ApiProperty({ description: 'Reason for cancellation', maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

export class SessionAttendeeDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'Whether student was present' })
  @IsBoolean()
  present!: boolean;
}

export class RecordSessionAttendanceDto {
  @ApiProperty({
    description: 'Attendance records (max 500)',
    type: [SessionAttendeeDto],
  })
  @IsArray()
  // Bound the nested array: attendees fan out into a bulk attendance write, so
  // an unbounded list is an amplified-write vector. 500 covers any single
  // activity roster with margin.
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => SessionAttendeeDto)
  attendees!: SessionAttendeeDto[];
}

export class SessionsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Filter by activity', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  activityId?: string;

  @ApiPropertyOptional({ description: 'From date' })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({ description: 'To date' })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiPropertyOptional({
    description: 'Upcoming only',
    example: 'true',
    maxLength: 5,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  upcoming?: string;
}

// ============ HOUSES ============

export class ListHousesQueryDto {
  @ApiPropertyOptional({
    description:
      'School/organization whose houses to list; required when a tenant has multiple schools',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  organization_id?: string;
}

export class CreateHouseDto {
  @ApiProperty({ description: 'House name', example: 'Eagle House' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ description: 'House color', example: '#FF0000' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  color?: string;

  @ApiPropertyOptional({ description: 'House motto' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  motto?: string;

  @ApiPropertyOptional({
    description: 'House master (staff) ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  house_master_id?: string;
}

export class UpdateHouseDto {
  @ApiPropertyOptional({ description: 'House name' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'House color' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  color?: string;

  @ApiPropertyOptional({ description: 'House motto' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  motto?: string;

  @ApiPropertyOptional({
    description: 'House master (staff) ID',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  house_master_id?: string;
}

export class AssignStudentToHouseDto {
  @ApiProperty({ description: 'Student ID', format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiProperty({ description: 'House ID', format: 'uuid' })
  @IsUUID()
  houseId!: string;

  @ApiProperty({ description: 'Academic year ID', format: 'uuid' })
  @IsUUID()
  academicYearId!: string;
}

// ============ HOUSE POINTS ============

export class AwardHousePointsDto {
  @ApiPropertyOptional({
    description: 'Student who earned the points',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  studentId?: string;

  @ApiProperty({
    description: 'Points to award',
    example: 10,
    minimum: 1,
    maximum: HOUSE_POINTS_MAX,
  })
  @IsNumber()
  @Min(1)
  @Max(HOUSE_POINTS_MAX, {
    message: `points cannot exceed ${HOUSE_POINTS_MAX}`,
  })
  points!: number;

  @ApiProperty({ description: 'Reason for awarding points', maxLength: 500 })
  @IsString()
  @IsNotEmpty()
  // house_points.reason is free-text; cap the write so an oversized body cannot
  // bloat the leaderboard rows / audit trail.
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({
    description: 'Category (academic, sports, discipline, etc.)',
  })
  @IsOptional()
  @IsString()
  // house_points.category is VarChar(50); cap so an overshoot 400s, not 500s.
  @MaxLength(50)
  category?: string;
}

// ============ SPORTS ============

export class CreateSportsTeamDto {
  @ApiProperty({
    description: 'Team name',
    example: 'U16 Football',
    maxLength: 255,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ description: 'Sport', example: 'Football', maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  sport!: string;

  @ApiPropertyOptional({
    description: 'Category (e.g., U14, U16, Open)',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({
    description: 'Season the team competes in (FR-024)',
    example: '2027',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  season?: string;

  @ApiProperty({
    description:
      'Idempotent intent id (FR-024): a repeated intent answers the team the earlier send already created',
    format: 'uuid',
    example: '50000000-0000-4000-8000-000000000001',
  })
  @IsUUID()
  intent_id!: string;

  @ApiPropertyOptional({ description: 'Coach user ID', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  coach_id?: string;
}

export class CreateSportsEventDto {
  @ApiProperty({
    maxLength: 255,
    description: 'Event name',
    example: 'Inter-School Tournament',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ description: 'Sport', example: 'Football' })
  @IsString()
  @IsNotEmpty()
  // Persists to sports_events.event_type VarChar(100); cap to 400 not 500.
  @MaxLength(100)
  sport!: string;

  @ApiPropertyOptional({
    description: 'Opponent team/school name',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  opponent?: string;

  @ApiPropertyOptional({ description: 'Event location', maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  location?: string;

  @ApiProperty({ description: 'Event date', example: '2026-04-15' })
  @IsDateString()
  event_date!: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class UpdateSportsEventDto {
  @ApiPropertyOptional({ description: 'Result (e.g., Won, Lost, Draw)' })
  @IsOptional()
  @IsString()
  // Persists to sports_events.result VarChar(50); cap to 400 not 500.
  @MaxLength(50)
  result?: string;

  @ApiPropertyOptional({
    description: 'Final score',
    example: '3-1',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  score?: string;
}

export class SportsEventsQueryDto {
  @ApiPropertyOptional({
    description: 'Upcoming events only',
    example: 'true',
    maxLength: 5,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5)
  upcoming?: string;

  @ApiPropertyOptional({
    description: 'Rows to return (FR-014: at most 100 per page)',
    type: 'integer',
    example: 15,
    default: 15,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Transform(({ value }) => queryInt(value))
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
