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
  IsBoolean,
} from 'class-validator';

// =============================================================================
// Pre-Primary DTOs
// =============================================================================

export class CreateActivityAssessmentDto {
  @IsUUID()
  student_id!: string;

  @IsString()
  activity_type!: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsNumber()
  @IsOptional()
  score?: number;

  @IsDateString()
  @IsOptional()
  assessment_date?: string;
}

export class RecordMilestoneProgressDto {
  @IsUUID()
  student_id!: string;

  @IsUUID()
  milestone_id!: string;

  @IsString()
  status!: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsDateString()
  @IsOptional()
  achieved_date?: string;

  @IsDateString()
  @IsOptional()
  observed_date?: string;
}

export class CreateDailyReportDto {
  @IsUUID()
  student_id!: string;

  @IsDateString()
  report_date!: string;

  @IsString()
  @IsOptional()
  mood?: string;

  @IsString()
  @IsOptional()
  activities?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsString()
  @IsOptional()
  activities_summary?: string;

  @IsString()
  @IsOptional()
  learning_highlights?: string;

  @IsString()
  @IsOptional()
  areas_to_work_on?: string;

  @IsString()
  @IsOptional()
  bathroom_notes?: string;

  @IsString()
  @IsOptional()
  nap_summary?: string;

  @IsString()
  @IsOptional()
  meal_summary?: string;

  @IsString()
  @IsOptional()
  teacher_notes?: string;

  @IsBoolean()
  @IsOptional()
  sent_to_parent?: boolean;
}

export class RecordFeedingLogDto {
  @IsUUID()
  student_id!: string;

  @IsDateString()
  feeding_time!: string;

  @IsString()
  meal_type!: string;

  @IsString()
  @IsOptional()
  food_items?: string;

  @IsString()
  @IsOptional()
  amount_consumed?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsDateString()
  log_date!: string;

  @IsString()
  @IsOptional()
  amount_eaten?: string;
}

export class RecordNapLogDto {
  @IsUUID()
  student_id!: string;

  @IsDateString()
  start_time!: string;

  @IsDateString()
  @IsOptional()
  end_time?: string;

  @IsString()
  @IsOptional()
  quality?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsDateString()
  log_date!: string;

  @IsNumber()
  @IsOptional()
  duration_minutes?: number;
}

export class RecordToiletLogDto {
  @IsUUID()
  student_id!: string;

  @IsDateString()
  log_time!: string;

  @IsString()
  type!: string;

  @IsBoolean()
  @IsOptional()
  successful?: boolean;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsDateString()
  log_date!: string;

  @IsString()
  event_type!: string;

  @IsString()
  @IsOptional()
  initiated_by?: string;
}

// =============================================================================
// Primary DTOs
// =============================================================================

export class UpdateKCPEProgressDto {
  @IsUUID()
  @IsOptional()
  student_id?: string;

  @IsUUID()
  @IsOptional()
  module_id?: string;

  @IsNumber()
  @IsOptional()
  progress_percentage?: number;

  @IsBoolean()
  @IsOptional()
  is_complete?: boolean;
}

export class RecordReadingAssessmentDto {
  @IsUUID()
  student_id!: string;

  @IsString()
  reading_level!: string;

  @IsNumber()
  @IsOptional()
  fluency_score?: number;

  @IsNumber()
  @IsOptional()
  comprehension_score?: number;

  @IsDateString()
  @IsOptional()
  assessment_date?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

// =============================================================================
// JSS DTOs
// =============================================================================

export class CreatePracticalAssessmentDto {
  @IsString()
  name!: string;

  @IsString()
  subject!: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @IsOptional()
  max_score?: number;

  @IsDateString()
  @IsOptional()
  due_date?: string;
}

export class RecordPracticalScoreDto {
  @IsUUID()
  assessment_id!: string;

  @IsUUID()
  student_id!: string;

  @IsNumber()
  score!: number;

  @IsString()
  @IsOptional()
  feedback?: string;
}

export class CreateCareerActivityDto {
  @IsString()
  name!: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsDateString()
  @IsOptional()
  activity_date?: string;
}

export class RecordCareerInterestDto {
  @IsUUID()
  @IsOptional()
  student_id?: string;

  @IsString()
  interest!: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class JoinClubDto {
  @IsUUID()
  club_id!: string;

  @IsUUID()
  @IsOptional()
  student_id?: string;
}

export class CreateClubDto {
  @IsString()
  name!: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsUUID()
  @IsOptional()
  patron_id?: string;

  @IsString()
  @IsOptional()
  meeting_schedule?: string;

  @IsString()
  @IsOptional()
  meeting_location?: string;

  @IsNumber()
  @IsOptional()
  max_members?: number;

  @IsString()
  @IsOptional()
  requirements?: string;
}

export class UpdateClubDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  category?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsUUID()
  @IsOptional()
  patron_id?: string;

  @IsString()
  @IsOptional()
  meeting_schedule?: string;

  @IsString()
  @IsOptional()
  meeting_location?: string;

  @IsNumber()
  @IsOptional()
  max_members?: number;

  @IsString()
  @IsOptional()
  requirements?: string;

  @IsBoolean()
  @IsOptional()
  is_active?: boolean;
}

export class LeaveClubDto {
  @IsUUID()
  club_id!: string;

  @IsUUID()
  @IsOptional()
  student_id?: string;
}

// =============================================================================
// Secondary DTOs
// =============================================================================

export class AppointPrefectDto {
  @IsUUID()
  student_id!: string;

  @IsString()
  position!: string;

  @IsDateString()
  @IsOptional()
  appointment_date?: string;

  @IsString()
  @IsOptional()
  term?: string;
}

export class CreateUniversityApplicationDto {
  @IsUUID()
  @IsOptional()
  student_id?: string;

  @IsString()
  university_name!: string;

  @IsString()
  @IsOptional()
  course?: string;

  @IsString()
  @IsOptional()
  status?: string;

  @IsDateString()
  @IsOptional()
  application_date?: string;
}

export class UpdateUniversityApplicationDto {
  @IsString()
  @IsOptional()
  status?: string;

  @IsString()
  @IsOptional()
  notes?: string;

  @IsDateString()
  @IsOptional()
  decision_date?: string;
}

export class CreateCareerAssessmentDto {
  @IsUUID()
  student_id!: string;

  @IsString()
  assessment_type!: string;

  @IsString()
  @IsOptional()
  results?: string;

  @IsString()
  @IsOptional()
  recommendations?: string;

  @IsDateString()
  @IsOptional()
  assessment_date?: string;
}

export class AssignPrefectDutyDto {
  @IsUUID()
  prefect_id!: string;

  @IsString()
  duty!: string;

  @IsDateString()
  duty_date!: string;

  @IsString()
  @IsOptional()
  shift?: string;

  @IsString()
  @IsOptional()
  notes?: string;
}

export class CreateSubjectCombinationDto {
  @IsString()
  combination_code!: string;

  @IsString()
  combination_name!: string;

  @IsString()
  @IsOptional()
  stream?: string;

  @IsString({ each: true })
  subjects!: string[];

  @IsString()
  @IsOptional()
  requirements?: string;

  @IsString()
  @IsOptional()
  career_paths?: string;

  @IsNumber()
  @IsOptional()
  max_capacity?: number;
}

export class RegisterCourseDto {
  @IsUUID()
  course_id!: string;

  @IsUUID()
  @IsOptional()
  student_id?: string;

  @IsUUID()
  @IsOptional()
  semester_id?: string;
}

// -------------------------------------------------------
// Course Registration (Subject Combination)
// -------------------------------------------------------
export class RegisterSubjectCombinationDto {
  @IsUUID()
  combination_id!: string;

  @IsUUID()
  @IsOptional()
  student_id?: string;

  @IsUUID()
  @IsOptional()
  academic_year_id?: string;
}

export class WithdrawSubjectCombinationDto {
  @IsUUID()
  registration_id!: string;

  @IsString()
  @IsOptional()
  reason?: string;
}
