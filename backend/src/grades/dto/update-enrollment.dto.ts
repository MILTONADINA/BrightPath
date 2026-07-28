import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Body for PATCH /grades/enrollments/:enrollmentId.
 *
 * `gradePoints` is accepted for wire-compatibility with the portal, but the
 * `student_course_enrollments` table has no grade_points column, so it is not
 * persisted — the response derives grade_points from the letter grade instead.
 * The qualified name prevents Swagger replacing grade/gradePoints with the
 * enrollment-lifecycle status/withdrawal request schema.
 */
export class GradesUpdateEnrollmentDto {
  @ApiPropertyOptional({ description: 'Letter grade, e.g. "A"' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  grade?: string;

  @ApiPropertyOptional({ description: 'Grade points (not persisted; derived)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(10)
  gradePoints?: number;
}
