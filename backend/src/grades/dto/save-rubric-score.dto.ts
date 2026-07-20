import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * Save (upsert) a single rubric-criterion score for an assignment submission.
 * `submission_id` is taken from the route param; `criteria_id`/`level_id` are
 * tenant-validated FKs before the write. graded_by/graded_at are stamped
 * server-side from the JWT.
 */
export class SaveRubricScoreDto {
  @ApiProperty({ description: 'Rubric criterion id', format: 'uuid' })
  @IsUUID()
  criteria_id!: string;

  @ApiPropertyOptional({
    description: 'Selected performance level id',
    format: 'uuid',
  })
  @IsOptional()
  @IsUUID()
  level_id?: string;

  @ApiProperty({ description: 'Points awarded for this criterion' })
  @IsNumber()
  @Min(0)
  // submission_rubric_scores.points_awarded is @db.Decimal(6,2). The service's
  // ceiling guard is skipped when the criterion's max_points is 0, so cap here
  // at the column max — an out-of-range value returns 400, not a 22003 → 500.
  @Max(9999.99)
  points_awarded!: number;

  @ApiPropertyOptional({
    description: 'Feedback for this criterion',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  feedback?: string;
}
