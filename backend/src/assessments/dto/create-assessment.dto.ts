import {
  IsString,
  IsNumber,
  IsInt,
  IsOptional,
  IsUUID,
  IsEnum,
  IsDateString,
  MaxLength,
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
  // R60-05: the service resolves the caller's tenant server-side
  // (scopeAssessmentToCaller, R8-03 mass-assignment guard) and IGNORES this
  // field — the AssessmentsManager form never sends it, so keeping it required
  // made the global ValidationPipe 400 every Create. Optional + ignored.
  @ApiPropertyOptional({
    description: 'Tenant identifier (ignored; resolved server-side)',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  tenant_id?: string;

  @ApiProperty({ description: 'Assessment name' })
  @IsString()
  @MaxLength(255)
  name!: string;

  @ApiPropertyOptional({ description: 'Assessment description' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ enum: AssessmentType, description: 'Type of assessment' })
  @IsEnum(AssessmentType)
  type!: AssessmentType;

  // R60-05: subject_id / class_section_id / term_id are NULLABLE columns on the
  // assessments table, and the AssessmentsManager form creates generic
  // assessments without them — so they are OPTIONAL here (the global pipe
  // otherwise 400'd every Create/Edit). The in-tenant FK guard
  // (scopeAssessmentToCaller -> assertRefOwned) already skips an absent id, so
  // optional is safe (no cross-tenant leak via findFirst({id: undefined})).
  @ApiPropertyOptional({ description: 'Subject identifier', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({
    description: 'Class section identifier',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  class_section_id?: string;

  @ApiPropertyOptional({ description: 'Term identifier', format: 'uuid' })
  @IsOptional()
  @IsUUID()
  term_id?: string;

  @ApiPropertyOptional({
    description: 'Total marks for the assessment',
    minimum: 1,
    maximum: 1000,
  })
  // R14-08 (sibling): maps to assessments.max_marks (Int column). @IsInt rejects
  // a fractional max that the Int column + the @IsInt grade-write path reject.
  // R60-05: optional (defaults to 100 in the service) so the form's create works.
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  total_marks?: number;

  @ApiPropertyOptional({ description: 'Weight of assessment in final grade' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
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
