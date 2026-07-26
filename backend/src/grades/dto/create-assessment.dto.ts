import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsString,
  IsOptional,
  IsNumber,
  IsInt,
  IsDateString,
  IsUUID,
  IsIn,
  Min,
  Max,
  MaxLength,
} from 'class-validator';

// Enum sets the assessments row + downstream status transitions / report
// grouping key on. Out-of-enum values silently break publish/verify and
// findAll(where.status). Mirrors assessments/dto/create-assessment.dto.ts.
const ASSESSMENT_TYPES = ['cat', 'exam', 'quiz', 'assignment', 'project'];
// Privilege-escalation / mass-assignment guard: the create surface may only
// EXPRESS a non-privileged initial state. verified/released (and the
// downstream locked/submitted) are reached ONLY via the role-gated
// transition/verify chain (verifyAssessmentAsHOD / verifyAssessmentAsExamOfficer
// -> transitionAssessmentStatus). Defense-in-depth alongside the service-layer
// clampCreateAssessmentStatus.
const CREATE_ALLOWED_STATUSES = ['draft', 'published'];

// Keep this name module-qualified: Swagger otherwise merged it with the
// assessments DTO and hid grades-only max_marks/class_id request fields.
export class GradesCreateAssessmentDto {
  @ApiPropertyOptional({
    description: 'Tenant ID (usually derived from JWT)',
    format: 'uuid',
  })
  @IsUUID()
  @IsOptional()
  tenant_id!: string;

  @ApiProperty({ description: 'Assessment name', example: 'Mid-Term Exam' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({
    description: 'Assessment type',
    example: 'exam',
    enum: ASSESSMENT_TYPES,
  })
  @IsString()
  @IsIn(ASSESSMENT_TYPES)
  @IsOptional()
  type?: string;

  @ApiPropertyOptional({
    description: 'Weight in final grade (0-100)',
    example: 30,
  })
  @IsNumber()
  @Min(0)
  @Max(100, { message: 'weight cannot exceed 100' })
  @IsOptional()
  weight?: number;

  // R14-08: `assessments.max_marks` is a Prisma `Int` column (schema.prisma:586)
  // and BOTH grade-write DTOs enforce `@IsInt()` on max_marks (the matching
  // `grades.max_marks` column is also `Int`). Accepting a fractional max here
  // (@IsNumber) let an assessment be created with e.g. 7.5, which then 400s on
  // every online AND offline grade write — and on the offline replay that 400
  // is a non-connectivity error, so the sync op exhausts its retry budget and
  // the teacher's marks are silently lost (poison op). Enforce integer at
  // creation so the assessment DTO agrees with the schema and the grade DTOs.
  @ApiPropertyOptional({ description: 'Maximum possible marks', example: 100 })
  @IsInt()
  @Min(1)
  @Max(1000, { message: 'max_marks cannot exceed 1000' })
  @IsOptional()
  max_marks?: number;

  @ApiPropertyOptional({ description: 'Due date', example: '2026-04-15' })
  @IsDateString()
  @IsOptional()
  due_date?: string;

  @ApiPropertyOptional({
    description:
      'Initial status (draft|published only; verified/released are set via ' +
      'the role-gated approval chain)',
    enum: CREATE_ALLOWED_STATUSES,
  })
  @IsString()
  @IsIn(CREATE_ALLOWED_STATUSES)
  @IsOptional()
  status?: string;

  @ApiPropertyOptional({ description: 'Subject ID', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  subject_id?: string;

  @ApiPropertyOptional({ description: 'Class section ID', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  class_section_id?: string;

  @ApiPropertyOptional({ description: 'Class ID', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  class_id?: string;

  @ApiPropertyOptional({ description: 'Term ID', format: 'uuid' })
  @IsUUID()
  @IsOptional()
  term_id?: string;
}
