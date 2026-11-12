import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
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

/** Longest reviewer note stored with a review (matches the DB check). */
export const SUPPORT_CUE_NOTE_MAX = 2000;

/**
 * Body for POST /analytics/support-cues/:cueId/review (FR-005, spec API table:
 * `{ intent_id, outcome, note }`). The intent makes the review idempotent: a
 * replay of the same body returns the first result, and the same intent with
 * a different body is refused (IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST).
 */
export class ReviewSupportCueDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Idempotency key for this review',
  })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({ enum: REVIEW_OUTCOMES })
  @IsIn(REVIEW_OUTCOMES)
  outcome!: ReviewOutcome;

  @ApiPropertyOptional({
    maxLength: SUPPORT_CUE_NOTE_MAX,
    nullable: true,
    description:
      'Reviewer note stored with the review. For NEEDS_INFO it records what information is requested.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(SUPPORT_CUE_NOTE_MAX)
  note?: string;
}

/** Query for GET /analytics/support-cues and .../review-queue (FR-005, page <= 100). */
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
