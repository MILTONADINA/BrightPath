import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  Min,
  Max,
  IsOptional,
  IsString,
  MaxLength,
  IsBoolean,
} from 'class-validator';

/**
 * Body for POST /assignments/submissions/:id/grade. The score upper bound is
 * enforced in the service against the parent assignment's max_score (the DTO
 * cannot see it), so only the lower bound + type are validated here.
 */
export class GradeSubmissionDto {
  @ApiProperty({ description: 'Points awarded for the submission.' })
  // assignment_submissions.score is Decimal(6,2): clamp to 2dp + column max.
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999.99)
  score!: number;

  @ApiPropertyOptional({ description: 'Optional letter/grade label.' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  grade?: string;

  @ApiPropertyOptional({ description: 'Feedback shown to the student.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  feedback?: string;

  @ApiPropertyOptional({
    description:
      'When true, immediately returns the graded work to the student.',
  })
  @IsOptional()
  @IsBoolean()
  return_to_student?: boolean;
}
