import {
  IsString,
  IsNumber,
  IsOptional,
  IsUUID,
  IsEnum,
  IsDateString,
  Min,
  Max,
} from 'class-validator';

export enum AssessmentType {
  EXAM = 'exam',
  QUIZ = 'quiz',
  ASSIGNMENT = 'assignment',
  PROJECT = 'project',
  CAT = 'cat',
  MIDTERM = 'midterm',
  FINAL = 'final',
}

export enum AssessmentStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  SUBMITTED = 'submitted',
  VERIFIED = 'verified',
  RELEASED = 'released',
}

export class CreateAssessmentDto {
  @IsUUID()
  tenant_id: string;

  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(AssessmentType)
  type: AssessmentType;

  @IsUUID()
  subject_id: string;

  @IsUUID()
  class_section_id: string;

  @IsUUID()
  term_id: string;

  @IsNumber()
  @Min(1)
  @Max(1000)
  total_marks: number;

  @IsOptional()
  @IsNumber()
  weight?: number;

  @IsOptional()
  @IsDateString()
  due_date?: string;

  @IsOptional()
  @IsEnum(AssessmentStatus)
  status?: AssessmentStatus;
}
