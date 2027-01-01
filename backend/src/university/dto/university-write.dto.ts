import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const ENROLLMENT_STATUSES = [
  'active',
  'on_leave',
  'suspended',
  'graduated',
  'withdrawn',
  'deferred',
] as const;

/**
 * Body for POST /university/enrollments (student → degree program).
 * Mirrors enrollStudentInProgram() which omits id/tenant_id/cumulative_gpa/
 * total_credits_earned/created_at/updated_at. registration_number width
 * matches the VarChar(100) column; status width the VarChar(50) column.
 */
export class CreateProgramEnrollmentDto {
  @ApiProperty({ description: 'Student being enrolled', format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ description: 'Degree program', format: 'uuid' })
  @IsUUID()
  program_id!: string;

  @ApiProperty({ description: 'Year of admission', example: 2026 })
  @IsInt()
  @Min(1900)
  @Max(3000)
  admission_year!: number;

  @ApiProperty({ description: 'Expected completion year', example: 2030 })
  @IsInt()
  @Min(1900)
  @Max(3000)
  expected_completion_year!: number;

  @ApiProperty({ description: 'Program registration number', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  registration_number!: string;

  @ApiPropertyOptional({ description: 'Current year of study', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  current_year_level?: number;

  @ApiPropertyOptional({ description: 'Current semester', example: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3)
  current_semester?: number;

  @ApiPropertyOptional({
    description: 'Enrollment status',
    enum: ENROLLMENT_STATUSES,
  })
  @IsOptional()
  @IsString()
  @IsIn(ENROLLMENT_STATUSES)
  @MaxLength(50)
  status?: string;
}
