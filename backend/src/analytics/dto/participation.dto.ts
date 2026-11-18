import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Max,
  Min,
} from 'class-validator';

const COLLECTION_CODES = ['participation.indicators'] as const;
const CONTEST_REVIEW_OUTCOMES = ['UPHELD', 'REJECTED', 'NEEDS_INFO'] as const;

/** Body for POST /analytics/participation/collection-policy/versions (FR-004, LB-07). */
export class ConfigureCollectionPolicyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Idempotency key for this version',
  })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({ enum: COLLECTION_CODES })
  @IsIn(COLLECTION_CODES)
  collection_code!: (typeof COLLECTION_CODES)[number];

  @ApiProperty({
    maxLength: 200,
    description: 'Reference to the signed school policy version',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  policy_ref!: string;
}

/** Body for POST /analytics/participation/collection-policy/withdrawals (FR-004). */
export class WithdrawCollectionPolicyDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Idempotency key for this withdrawal',
  })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({ enum: COLLECTION_CODES })
  @IsIn(COLLECTION_CODES)
  collection_code!: (typeof COLLECTION_CODES)[number];

  @ApiProperty({
    maxLength: 200,
    description: 'Reference to the signed withdrawal record',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  policy_ref!: string;
}

/** Query for GET /analytics/participation/indicators (FR-001, page <= 100). */
export class ParticipationIndicatorsQueryDto {
  @ApiProperty({ format: 'uuid', description: 'Class section id' })
  @IsUUID('all')
  classId!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Approved indicator definition id',
  })
  @IsUUID('all')
  definitionId!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  from!: string;

  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  to!: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Keyset cursor (last learner id)',
  })
  @IsOptional()
  @IsUUID('all')
  cursor?: string;

  @ApiPropertyOptional({
    maxLength: 500,
    description:
      'Comma-separated response fields. Only raw-count indicator fields are returned; a quality, score or rank field is refused and counted as a denied field.',
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  fields?: string;
}

/** Body for POST /analytics/participation/contests (FR-003). */
export class RaiseParticipationContestDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Indicator value being contested',
  })
  @IsUUID('all')
  value_id!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Idempotency key for this contest',
  })
  @IsUUID('all')
  intent_id!: string;
}

/** Body for POST /analytics/participation/contests/:contestId/review (FR-003). */
export class ReviewParticipationContestDto {
  @ApiProperty({ enum: CONTEST_REVIEW_OUTCOMES })
  @IsIn(CONTEST_REVIEW_OUTCOMES)
  outcome!: (typeof CONTEST_REVIEW_OUTCOMES)[number];
}

/**
 * Body for POST /analytics/participation/indicators/:valueId/contests (FR-003,
 * spec API table: `{ intent_id, reason }`). The value comes from the route.
 */
export class LmsAnalyticsIndicatorContestDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Idempotency key for this contest',
  })
  @IsUUID('all')
  intent_id!: string;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

/** 201 body of a recorded (or replayed) contest. */
export class LmsAnalyticsContestCreatedDto {
  @ApiProperty({ format: 'uuid' })
  contestId!: string;
}
