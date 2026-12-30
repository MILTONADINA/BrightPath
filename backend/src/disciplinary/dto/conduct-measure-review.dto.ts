import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MEASURE_REVIEW_DECISIONS } from '../conduct/conduct-measure-review.policy';

/**
 * FR-002 / US-60.2: one independent review of a protective measure (continue,
 * extend or end). The global ValidationPipe runs with whitelist and
 * forbidNonWhitelisted, so a tenant, school, reviewer, action, finding,
 * sanction or status field is refused with 400. The reviewer is the
 * authenticated actor; the review instant is server-derived.
 */
export class ConductMeasureReviewDto {
  @ApiProperty({
    description:
      'Client-generated intent id; a replay with it yields one review',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description: 'Independent review decision',
    enum: MEASURE_REVIEW_DECISIONS,
  })
  @IsIn(MEASURE_REVIEW_DECISIONS)
  decision!: (typeof MEASURE_REVIEW_DECISIONS)[number];

  @ApiProperty({
    description: 'Closed reason code (lowercase, underscores)',
    maxLength: 120,
  })
  @IsString()
  @MaxLength(120)
  @Matches(/^[a-z0-9_]+$/)
  reason_code!: string;

  @ApiPropertyOptional({
    description:
      'Extend only: next independent review-by instant (future, before new_expires_at)',
    format: 'date-time',
    nullable: true,
  })
  @IsDateString()
  @IsOptional()
  new_review_by?: string;

  @ApiPropertyOptional({
    description: 'Extend only: new expiry instant of the measure',
    format: 'date-time',
    nullable: true,
  })
  @IsDateString()
  @IsOptional()
  new_expires_at?: string;
}

/** FR-002: the recorded review as returned to the client. */
export class ConductMeasureReviewResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  measure_id!: string;

  @ApiProperty({ enum: MEASURE_REVIEW_DECISIONS })
  decision!: string;

  @ApiProperty()
  reason_code!: string;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  new_review_by!: string | null;

  @ApiProperty({ format: 'date-time', nullable: true, type: String })
  new_expires_at!: string | null;

  @ApiProperty({ format: 'uuid' })
  reviewer_id!: string;

  @ApiProperty({ format: 'date-time' })
  reviewed_at!: string;

  @ApiProperty({
    description: 'True when this call replayed an earlier review',
  })
  replayed!: boolean;
}
