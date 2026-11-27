/**
 * Institution Module DTOs
 *
 * DTOs for Pre-Primary, Primary, JSS, and Secondary institution-level operations.
 */
import {
  IsString,
  IsOptional,
  IsDateString,
  IsUUID,
  IsNumber,
  IsInt,
  IsBoolean,
  IsArray,
  IsIn,
  MaxLength,
  Min,
  Max,
  ArrayMaxSize,
} from 'class-validator';

// Milestone progression statuses persisted to child_milestone_progress.status
// (VarChar(50)). Grounded in the portal statusConfig + the in_progress value
// emitted by the preprimary hooks/API; the DB default is not_started.
const MILESTONE_STATUSES = [
  'not_started',
  'emerging',
  'developing',
  'in_progress',
  'achieved',
  'exceeded',
] as const;
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

// =============================================================================
// Pre-Primary DTOs
// =============================================================================

// engagement_level maps to activity_assessments.engagement_level (nullable text).
// Grounded in the portal RecordActivityDialog select + the ActivityAssessment
// interface union — anything else is rejected with 400 rather than silently
// persisted.
const ENGAGEMENT_LEVELS = ['high', 'moderate', 'low', 'disengaged'] as const;

// university_applications.status allowlist. Grounded in the portal
// UniversityApplications statusOptions (drafting…enrolled) plus the service
// default 'pending'. The decision states (accepted/waitlisted/rejected/enrolled)
// are staff-authored; the service forces a student/parent caller to 'pending'.
// Anything outside this set is rejected with 400 rather than silently persisted.
const UNIVERSITY_APPLICATION_STATUSES = [
  'pending',
  'drafting',
  'submitted',
  'under_review',
  'accepted',
  'waitlisted',
  'rejected',
  'enrolled',
] as const;

export class CreateActivityAssessmentDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({
    description: 'Type of activity being assessed',
    maxLength: 50,
  })
  @IsString()
  @MaxLength(50)
  activity_type!: string;

  @ApiPropertyOptional({
    description: 'Human-readable name of the activity (e.g. "Block Tower")',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  @IsOptional()
  activity_name?: string;

  @ApiPropertyOptional({
    description: "Child's engagement level during the activity",
    enum: ENGAGEMENT_LEVELS,
  })
  @IsString()
  @IsIn(ENGAGEMENT_LEVELS)
  @IsOptional()
  engagement_level?: string;

  @ApiPropertyOptional({
    description: 'Skills the child demonstrated during the activity',
    type: [String],
    maxItems: 100,
  })
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  @ArrayMaxSize(100)
  @MaxLength(255, { each: true })
  skill_demonstrated?: string[];

  @ApiPropertyOptional({
    description: "Observations of the child's behaviour during the activity",
    maxLength: 5000,
  })
  @IsString()
  @MaxLength(5000)
  @IsOptional()
  observations?: string;

  @ApiPropertyOptional({ description: 'Assessment notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Assessment score' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1000)
  @IsOptional()
  score?: number;

  @ApiPropertyOptional({ description: 'Date of assessment in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  assessment_date?: string;
}

export class RecordMilestoneProgressDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Milestone identifier', format: 'uuid' })
  @IsUUID()
  milestone_id!: string;

  @ApiProperty({
    description: 'Milestone status',
    enum: MILESTONE_STATUSES,
  })
  @IsString()
  @MaxLength(50)
  @IsIn(MILESTONE_STATUSES)
  status!: string;

  @ApiPropertyOptional({
    description: 'Notes on milestone progress',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Date milestone was achieved' })
  @IsDateString()
  @IsOptional()
  achieved_date?: string;

  @ApiPropertyOptional({ description: 'Date milestone was observed' })
  @IsDateString()
  @IsOptional()
  observed_date?: string;
}

export class CreateDailyReportDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Report date in ISO 8601 format' })
  @IsDateString()
  report_date!: string;

  @ApiPropertyOptional({ description: 'Student mood', maxLength: 50 })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  mood?: string;

  @ApiPropertyOptional({
    description: 'Activities description',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  activities?: string;

  @ApiPropertyOptional({ description: 'General notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({
    description: 'Summary of activities',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  activities_summary?: string;

  @ApiPropertyOptional({ description: 'Learning highlights', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  learning_highlights?: string;

  @ApiPropertyOptional({
    description: 'Areas that need improvement',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  areas_to_work_on?: string;

  @ApiPropertyOptional({ description: 'Bathroom notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  bathroom_notes?: string;

  @ApiPropertyOptional({ description: 'Nap summary' })
  @IsString()
  @MaxLength(50)
  @IsOptional()
  nap_summary?: string;

  @ApiPropertyOptional({ description: 'Meal summary', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  meal_summary?: string;

  @ApiPropertyOptional({ description: 'Teacher notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  teacher_notes?: string;

  @ApiPropertyOptional({ description: 'Whether report was sent to parent' })
  @IsBoolean()
  @IsOptional()
  sent_to_parent?: boolean;
}

export class RecordFeedingLogDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Feeding time in ISO 8601 format' })
  @IsDateString()
  feeding_time!: string;

  @ApiProperty({ description: 'Type of meal (e.g. breakfast, lunch, snack)' })
  @IsString()
  @MaxLength(50)
  meal_type!: string;

  @ApiPropertyOptional({ description: 'Food items consumed', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  food_items?: string;

  @ApiPropertyOptional({ description: 'Amount consumed', maxLength: 50 })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  amount_consumed?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;

  @ApiProperty({ description: 'Log date in ISO 8601 format' })
  @IsDateString()
  log_date!: string;

  @ApiPropertyOptional({ description: 'Amount eaten' })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  amount_eaten?: string;
}

export class RecordNapLogDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Nap start time in ISO 8601 format' })
  @IsDateString()
  start_time!: string;

  @ApiPropertyOptional({ description: 'Nap end time in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  end_time?: string;

  @ApiPropertyOptional({ description: 'Sleep quality' })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  quality?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;

  @ApiProperty({ description: 'Log date in ISO 8601 format' })
  @IsDateString()
  log_date!: string;

  @ApiPropertyOptional({ description: 'Duration in minutes' })
  @IsNumber()
  @IsOptional()
  @Min(0)
  @Max(1440)
  duration_minutes?: number;
}

export class RecordToiletLogDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Log time in ISO 8601 format' })
  @IsDateString()
  log_time!: string;

  @ApiProperty({ description: 'Toilet event type', maxLength: 50 })
  @IsString()
  @MaxLength(50)
  type!: string;

  @ApiPropertyOptional({ description: 'Whether the attempt was successful' })
  @IsBoolean()
  @IsOptional()
  successful?: boolean;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;

  @ApiProperty({ description: 'Log date in ISO 8601 format' })
  @IsDateString()
  log_date!: string;

  @ApiProperty({ description: 'Event type identifier' })
  @IsString()
  @MaxLength(50) // persisted into toilet_training_logs.type VarChar(50); cap to 400 not 500
  event_type!: string;

  @ApiPropertyOptional({
    description: 'Who initiated the event',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  initiated_by?: string;
}

// =============================================================================
// Primary DTOs
// =============================================================================

export class UpdateKCPEProgressDto {
  @ApiPropertyOptional({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  student_id?: string;

  @ApiPropertyOptional({ description: 'Module identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  module_id?: string;

  @ApiPropertyOptional({
    description: 'Progress percentage',
    minimum: 0,
    maximum: 100,
  })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  // progress_percentage maps to kcpe_student_progress.score Decimal(5,2) via
  // primary-progress-map.helper.ts — the column holds at most 999.99, and 100 is
  // the correct semantic ceiling for a percentage. An unbounded value overflowed
  // the column and 5xx'd on the write; a negative value was likewise accepted.
  @Max(100)
  @IsOptional()
  progress_percentage?: number;

  @ApiPropertyOptional({ description: 'Whether the module is complete' })
  @IsBoolean()
  @IsOptional()
  is_complete?: boolean;
}

export class KCPEStatsQueryDto {
  @ApiPropertyOptional({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  student_id?: string;
}

export class RecordReadingAssessmentDto {
  @ApiProperty({
    description: 'Client-generated replay identifier',
    format: 'uuid',
  })
  @IsUUID()
  id!: string;

  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Reading level', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  reading_level!: string;

  @ApiPropertyOptional({ description: 'Fluency in words per minute' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1000)
  @IsOptional()
  fluency_wpm?: number;

  @ApiPropertyOptional({ description: 'Accuracy percentage' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  @IsOptional()
  accuracy_percent?: number;

  @ApiPropertyOptional({ description: 'Comprehension score' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  // comprehension_score maps to reading_levels.comprehension_score Decimal(5,2)
  // — the column holds at most 999.99, so @Max(1000) overflowed and 5xx'd on
  // the write (mirrors the JSS max_score/score fixes below).
  @Max(999.99)
  @IsOptional()
  comprehension_score?: number;

  @ApiPropertyOptional({ description: 'Assessment date in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  assessment_date?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;
}

// =============================================================================
// JSS DTOs
// =============================================================================

export class CreatePracticalAssessmentDto {
  @ApiProperty({ description: 'Assessment name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiProperty({ description: 'Subject name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  subject!: string;

  @ApiPropertyOptional({
    description: 'Assessment description',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Maximum score' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(1, {
    message: 'max_score must be greater than 0 (used as a score divisor)',
  })
  // max_score maps to jss_practical_assessments.max_score Decimal(5,2) — the
  // column holds at most 999.99, so @Max(1000) overflowed and 5xx'd on the write.
  @Max(999.99)
  @IsOptional()
  max_score?: number;

  @ApiPropertyOptional({ description: 'Due date in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  due_date?: string;

  @ApiPropertyOptional({
    description: 'Skills assessed',
    type: [String],
    maxItems: 100,
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  @ArrayMaxSize(100)
  @MaxLength(255, { each: true })
  skills_assessed?: string[];
}

export class RecordPracticalScoreDto {
  @ApiProperty({ description: 'Assessment identifier', format: 'uuid' })
  @IsUUID()
  assessment_id!: string;

  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Score achieved' })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  // score maps to jss_practical_scores.score Decimal(5,2) — the column holds at
  // most 999.99, so @Max(1000) overflowed and 5xx'd on the write.
  @Max(999.99)
  score!: number;

  @ApiPropertyOptional({
    description: 'Feedback for the student',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  feedback?: string;
}

export class CreateCareerActivityDto {
  @ApiProperty({ description: 'Activity name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Activity category', maxLength: 100 })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ description: 'Activity description', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ description: 'Activity date in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  activity_date?: string;

  @ApiPropertyOptional({
    description: 'Activity type (career_exploration_activities.activity_type)',
    maxLength: 100,
  })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  activity_type?: string;

  @ApiPropertyOptional({ description: 'Facilitator name', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  facilitator?: string;

  @ApiPropertyOptional({ description: 'Maximum participants' })
  @IsInt()
  @Min(1)
  // INV-CONTRACT-007 / INV-VERIFY-013: career_exploration_activities.
  // max_participants is int4, so reject overflow before the create call.
  @Max(100_000)
  @IsOptional()
  max_participants?: number;
}

export class RecordCareerInterestDto {
  @ApiPropertyOptional({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  student_id?: string;

  @ApiProperty({ description: 'Career interest', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  interest!: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;
}

export class JoinClubDto {
  @ApiProperty({ description: 'Club identifier', format: 'uuid' })
  @IsUUID()
  club_id!: string;

  @ApiPropertyOptional({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  student_id?: string;
}

export class CreateClubDto {
  @ApiProperty({ description: 'Club name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Club category', maxLength: 100 })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ description: 'Club description', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Patron (staff) identifier',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  patron_id?: string;

  @ApiPropertyOptional({ description: 'Meeting schedule', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  meeting_schedule?: string;

  @ApiPropertyOptional({ description: 'Meeting location', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  meeting_location?: string;

  @ApiPropertyOptional({ description: 'Maximum number of members' })
  @IsNumber()
  @IsOptional()
  @Min(1)
  @Max(100_000)
  max_members?: number;

  @ApiPropertyOptional({
    description: 'Requirements for joining',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  requirements?: string;
}

export class UpdateClubDto {
  @ApiPropertyOptional({ description: 'Club name', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  name?: string;

  @ApiPropertyOptional({ description: 'Club category', maxLength: 100 })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  category?: string;

  @ApiPropertyOptional({ description: 'Club description', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Patron (staff) identifier',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  patron_id?: string;

  @ApiPropertyOptional({ description: 'Meeting schedule', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  meeting_schedule?: string;

  @ApiPropertyOptional({ description: 'Meeting location', maxLength: 255 })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  meeting_location?: string;

  @ApiPropertyOptional({ description: 'Maximum number of members' })
  @IsNumber()
  @IsOptional()
  @Min(1)
  @Max(100_000)
  max_members?: number;

  @ApiPropertyOptional({
    description: 'Requirements for joining',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  requirements?: string;

  @ApiPropertyOptional({ description: 'Whether the club is active' })
  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class LeaveClubDto {
  @ApiProperty({ description: 'Club identifier', format: 'uuid' })
  @IsUUID()
  club_id!: string;

  @ApiPropertyOptional({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  student_id?: string;
}

// =============================================================================
// Secondary DTOs
// =============================================================================

export class AppointPrefectDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Prefect position title', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  position!: string;

  @ApiPropertyOptional({ description: 'Appointment date in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  appointment_date?: string;

  @ApiPropertyOptional({
    description: 'Board category',
    enum: ['school', 'house', 'class', 'department'],
    maxLength: 50,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({
    description: 'House name (for house prefects)',
    maxLength: 255,
  })
  @IsString()
  @IsOptional()
  @MaxLength(255)
  house_name?: string;

  @ApiPropertyOptional({
    description: 'Duties/responsibilities',
    type: [String],
    maxItems: 100,
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  @ArrayMaxSize(100)
  @MaxLength(255, { each: true })
  responsibilities?: string[];

  @ApiPropertyOptional({ description: 'Academic term', maxLength: 100 })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  term?: string;
}

export class CreateUniversityApplicationDto {
  @ApiProperty({
    description: 'Client-generated replay identifier',
    format: 'uuid',
  })
  @IsUUID()
  id!: string;

  @ApiPropertyOptional({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  student_id?: string;

  @ApiProperty({ description: 'Name of the university', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  university_name!: string;

  @ApiPropertyOptional({
    description: 'Country the university is in',
    maxLength: 100,
  })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  country?: string;

  @ApiPropertyOptional({
    description:
      'Program/course applied for (persisted to program_applied). Preferred field.',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  @IsOptional()
  program_applied?: string;

  @ApiPropertyOptional({
    description: 'Course applied for (legacy alias of program_applied)',
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  @IsOptional()
  course?: string;

  @ApiPropertyOptional({
    description: 'Application status',
    enum: UNIVERSITY_APPLICATION_STATUSES,
  })
  @IsString()
  @IsIn(UNIVERSITY_APPLICATION_STATUSES)
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Application date in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  application_date?: string;
}

export class UpdateUniversityApplicationDto {
  @ApiPropertyOptional({
    description: 'Application status',
    enum: UNIVERSITY_APPLICATION_STATUSES,
  })
  @IsString()
  @IsIn(UNIVERSITY_APPLICATION_STATUSES)
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ description: 'Decision date in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  decision_date?: string;
}

export class CreateCareerAssessmentDto {
  @ApiProperty({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Type of career assessment', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  assessment_type!: string;

  @ApiPropertyOptional({ description: 'Assessment results', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  results?: string;

  @ApiPropertyOptional({
    description: 'Recommendations based on assessment',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  recommendations?: string;

  @ApiPropertyOptional({ description: 'Counselor session notes' })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  counselor_notes?: string;

  @ApiPropertyOptional({
    description: 'Recommended career paths for the student',
    type: [String],
    maxItems: 100,
  })
  @ArrayMaxSize(100)
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  @ArrayMaxSize(100)
  @MaxLength(255, { each: true })
  recommended_careers?: string[];

  @ApiPropertyOptional({ description: 'Assessment date in ISO 8601 format' })
  @IsDateString()
  @IsOptional()
  assessment_date?: string;
}

export class AssignPrefectDutyDto {
  @ApiProperty({
    description: 'Client-generated replay identifier',
    format: 'uuid',
  })
  @IsUUID()
  id!: string;

  @ApiProperty({ description: 'Prefect identifier', format: 'uuid' })
  @IsUUID()
  prefect_id!: string;

  @ApiProperty({ description: 'Duty description', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  duty!: string;

  @ApiProperty({ description: 'Duty date in ISO 8601 format' })
  @IsDateString()
  duty_date!: string;

  @ApiPropertyOptional({ description: 'Duty shift', maxLength: 100 })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  shift?: string;

  @ApiPropertyOptional({ description: 'Additional notes', maxLength: 5000 })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  notes?: string;
}

export class CreateSubjectCombinationDto {
  @ApiProperty({ description: 'Combination code', maxLength: 50 })
  @IsString()
  @MaxLength(50)
  combination_code!: string;

  @ApiProperty({ description: 'Combination name', maxLength: 255 })
  @IsString()
  @MaxLength(255)
  combination_name!: string;

  @ApiPropertyOptional({ description: 'Stream identifier', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  @IsOptional()
  stream?: string;

  @ApiProperty({
    description: 'List of subject identifiers',
    type: [String],
    maxItems: 100,
  })
  @IsString({ each: true })
  @ArrayMaxSize(100)
  @MaxLength(255, { each: true })
  subjects!: string[];

  @ApiPropertyOptional({
    description: 'Requirements for the combination',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  requirements?: string;

  @ApiPropertyOptional({
    description: 'Career paths associated with this combination',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  career_paths?: string;

  @ApiPropertyOptional({ description: 'Maximum capacity' })
  @IsNumber()
  @IsOptional()
  @Min(1)
  @Max(100_000)
  max_capacity?: number;
}

export class RegisterCourseDto {
  @ApiProperty({ description: 'Course identifier', format: 'uuid' })
  @IsUUID()
  course_id!: string;

  @ApiPropertyOptional({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  student_id?: string;

  @ApiPropertyOptional({ description: 'Semester identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  semester_id?: string;
}

// -------------------------------------------------------
// Course Registration (Subject Combination)
// -------------------------------------------------------
export class RegisterSubjectCombinationDto {
  @ApiProperty({ description: 'Combination identifier', format: 'uuid' })
  @IsUUID()
  combination_id!: string;

  @ApiPropertyOptional({ description: 'Student identifier', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  student_id?: string;

  @ApiPropertyOptional({
    description: 'Academic year identifier',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  academic_year_id?: string;
}

export class WithdrawSubjectCombinationDto {
  @ApiProperty({ description: 'Registration identifier', format: 'uuid' })
  @IsUUID()
  registration_id!: string;

  @ApiPropertyOptional({
    description: 'Reason for withdrawal',
    maxLength: 5000,
  })
  @IsString()
  @IsOptional()
  @MaxLength(5000)
  reason?: string;
}
