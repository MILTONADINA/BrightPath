import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsUUID,
  IsString,
  IsBoolean,
  IsNumber,
  IsDateString,
  IsIn,
  IsPositive,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { LMS_SUBMISSION_FORMATS } from '../lms-submission-format.constants';

/**
 * Body for POST /lms/assignments.
 *
 * Mirrors the portal's `AssignmentInput` (LMSAssignment minus the server-owned
 * id/tenant_id/created_at/updated_at). `created_by` is accepted for wire
 * compatibility but IGNORED — the creator is always resolved from the JWT.
 * Column widths: title VarChar(500); max_score Decimal(6,2) → ≤ 9999.99;
 * late_penalty_percent Decimal(5,2), constrained to a 0-100 percent.
 */
export class CreateLmsAssignmentDto {
  @ApiPropertyOptional({
    format: 'uuid',
    deprecated: true,
    description:
      'Not an approved anchor: a value is refused with ASSIGNMENT_ANCHOR_INVALID.',
  })
  @IsOptional()
  @IsUUID()
  course_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  course_offering_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  subject_id?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  class_id?: string;

  @ApiProperty({ maxLength: 500 })
  @IsString()
  @MaxLength(500)
  title!: string;

  @ApiProperty({ maxLength: 10000 })
  @IsString()
  @MaxLength(10000)
  description!: string;

  @ApiPropertyOptional({ maxLength: 10000 })
  @IsOptional()
  @IsString()
  @MaxLength(10000)
  instructions?: string;

  @ApiPropertyOptional({
    minimum: 0,
    maximum: 9999.99,
    description:
      'Must be greater than 0; a zero or negative maximum is refused.',
  })
  @IsOptional()
  @IsNumber()
  @IsPositive()
  @Max(9999.99)
  max_score?: number;

  @ApiPropertyOptional({ enum: LMS_SUBMISSION_FORMATS })
  @IsOptional()
  @IsIn([...LMS_SUBMISSION_FORMATS])
  submission_format?: (typeof LMS_SUBMISSION_FORMATS)[number];

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional({
    deprecated: true,
    description:
      'Legacy wire field. Never read or written on the enabled path; true is refused with ASSIGNMENT_MUTABLE_POLICY_FIELD_FORBIDDEN.',
  })
  @IsOptional()
  @IsBoolean()
  allow_late_submission?: boolean;

  @ApiPropertyOptional({
    deprecated: true,
    description:
      'Legacy wire field. A penalty exists only as an authorized consequence record; any value is refused.',
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  late_penalty_percent?: number;

  @ApiPropertyOptional({
    deprecated: true,
    description:
      'Legacy wire field. Publication is POST /lms/assignments/:id/publish; true is refused.',
  })
  @IsOptional()
  @IsBoolean()
  is_published?: boolean;

  /** Accepted for wire compatibility; ignored — creator comes from the JWT. */
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  created_by?: string;
}
