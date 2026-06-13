import {
  IsString,
  IsNumber,
  IsInt,
  IsOptional,
  IsUUID,
  IsEnum,
  IsDateString,
  Min,
  Max,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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
  @ApiProperty({ description: 'Tenant identifier', format: 'uuid' })
  @IsUUID()
  tenant_id!: string;

  @ApiProperty({ description: 'Assessment name' })
  @IsString()
  name!: string;

  @ApiPropertyOptional({ description: 'Assessment description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: AssessmentType, description: 'Type of assessment' })
  @IsEnum(AssessmentType)
  type!: AssessmentType;

  @ApiProperty({ description: 'Subject identifier', format: 'uuid' })
  @IsUUID()
  subject_id!: string;

  @ApiProperty({ description: 'Class section identifier', format: 'uuid' })
  @IsUUID()
  class_section_id!: string;

  @ApiProperty({ description: 'Term identifier', format: 'uuid' })
  @IsUUID()
  term_id!: string;

  @ApiProperty({
    description: 'Total marks for the assessment',
    minimum: 1,
    maximum: 1000,
  })
  // R14-08 (sibling): maps to assessments.max_marks (Int column). @IsInt rejects
  // a fractional max that the Int column + the @IsInt grade-write path reject.
  @IsInt()
  @Min(1)
  @Max(1000)
  total_marks!: number;

  @ApiPropertyOptional({ description: 'Weight of assessment in final grade' })
  @IsOptional()
  @IsNumber()
  weight?: number;

  @ApiPropertyOptional({ description: 'Due date in ISO 8601 format' })
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional({
    enum: AssessmentStatus,
    description: 'Assessment status',
  })
  @IsOptional()
  @IsEnum(AssessmentStatus)
  status?: AssessmentStatus;
}
