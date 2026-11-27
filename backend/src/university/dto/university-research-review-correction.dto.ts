import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const REVIEW_CORRECTION_KINDS = ['correction', 'appeal'] as const;
export type ReviewCorrectionKind = (typeof REVIEW_CORRECTION_KINDS)[number];

/** Body for POST /university/research/:id/reviews/:reviewId/corrections. */
export class CreateReviewCorrectionDto {
  @ApiProperty({
    description: 'Idempotency key for this correction or appeal',
    format: 'uuid',
  })
  @IsUUID()
  intent_id!: string;

  @ApiProperty({
    description:
      'Correction resubmits required changes; appeal contests the decision. Neither replaces the original decision.',
    enum: REVIEW_CORRECTION_KINDS,
  })
  @IsIn(REVIEW_CORRECTION_KINDS as readonly string[])
  kind!: ReviewCorrectionKind;

  @ApiProperty({
    description: 'Reasons for the correction or appeal (at least one)',
    type: [String],
    minItems: 1,
    maxItems: 20,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @MaxLength(500, { each: true })
  reasons!: string[];
}

/** Query for GET /university/research/:id/reviews/:reviewId/corrections. */
export class ListReviewCorrectionsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(2147483647)
  offset?: number;
}
