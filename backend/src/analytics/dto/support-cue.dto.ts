import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import {
  REVIEW_OUTCOMES,
  ReviewOutcome,
} from '../lms-analytics-recognition.helper';

/** Body for POST /analytics/support-cues/indicator-values/:valueId/cues (FR-005). */
export class GenerateSupportCueDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Idempotency key for this generation',
  })
  @IsUUID('all')
  intent_id!: string;
}

/** Body for POST /analytics/support-cues/:cueId/review (FR-005). */
export class ReviewSupportCueDto {
  @ApiProperty({ enum: REVIEW_OUTCOMES })
  @IsIn(REVIEW_OUTCOMES)
  outcome!: ReviewOutcome;
}

/** Query for GET /analytics/support-cues/review-queue (FR-005, page <= 100). */
export class SupportCueQueueQueryDto {
  @ApiProperty({
    format: 'uuid',
    description: 'School leaf the queue is read for',
  })
  @IsUUID('all')
  organization_id!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsString()
  @IsUUID('all')
  cursor?: string;
}
