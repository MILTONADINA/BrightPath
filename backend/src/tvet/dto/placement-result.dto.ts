import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  PLACEMENT_OUTCOME_KINDS,
  PlacementOutcomeKind,
} from './placement-outcome.dto';

export const PLACEMENT_RESULT_BASES = [
  'publication',
  'appeal_resolution',
] as const;
export type PlacementResultBasis = (typeof PLACEMENT_RESULT_BASES)[number];

export const PLACEMENT_RESULT_APPEAL_DECISIONS = ['upheld', 'varied'] as const;
export type PlacementResultAppealDecision =
  (typeof PLACEMENT_RESULT_APPEAL_DECISIONS)[number];

export const PLACEMENT_RESULT_PROJECTION_STATES = [
  'none',
  'outcome_unpublished',
  'appeal_pending',
  'published',
] as const;
export type PlacementResultProjectionState =
  (typeof PLACEMENT_RESULT_PROJECTION_STATES)[number];

/** POST /tvet/attachments/:id/results body (feature-92 FR-013). */
export class PlacementResultPublishDto {
  @ApiProperty({ maxLength: 128, example: 'intent-placement-result-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The FR-012 outcome of this placement to publish; it must be the latest recorded outcome',
  })
  @IsUUID()
  outcome_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description:
      'The latest result version number the publisher read (0 when none is published); a stale value is refused with WORKFLOW.VERSION.STALE',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_result_version!: number;

  @ApiProperty({
    maxLength: 2000,
    description: 'Publication statement shown with the result',
  })
  @IsString()
  @Length(1, 2000)
  reason!: string;
}

/** POST /tvet/attachments/:id/results/appeals body (feature-92 FR-013). */
export class PlacementResultAppealOpenDto {
  @ApiProperty({ maxLength: 128, example: 'intent-placement-appeal-01' })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The published result version appealed; it must be the latest version',
  })
  @IsUUID()
  result_version_id!: string;

  @ApiProperty({ maxLength: 4000 })
  @IsString()
  @Length(1, 4000)
  grounds!: string;
}

/** POST /tvet/attachments/:id/results/appeals/:appealId/resolve body (feature-92 FR-013). */
export class PlacementResultAppealResolveDto {
  @ApiProperty({
    maxLength: 128,
    example: 'intent-placement-appeal-resolve-01',
  })
  @IsString()
  @Length(1, 128)
  intent_id!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 1,
    description:
      'The appealed (latest) result version number; a stale value is refused with WORKFLOW.VERSION.STALE',
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  base_result_version!: number;

  @ApiProperty({ enum: PLACEMENT_RESULT_APPEAL_DECISIONS })
  @IsIn(PLACEMENT_RESULT_APPEAL_DECISIONS)
  decision!: PlacementResultAppealDecision;

  @ApiPropertyOptional({
    enum: PLACEMENT_OUTCOME_KINDS,
    nullable: true,
    description:
      'Required when decision is varied and must differ from the appealed result; varying to completed requires the approved assessment rule to be met',
  })
  @ValidateIf((o: PlacementResultAppealResolveDto) => o.decision === 'varied')
  @IsIn(PLACEMENT_OUTCOME_KINDS)
  outcome_kind?: PlacementOutcomeKind | null;

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @Length(1, 2000)
  reason!: string;
}

/** GET /tvet/attachments/:id/results query: bounded keyset page of the history. */
export class PlacementResultHistoryQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    maximum: 2147483647,
    minimum: 2,
    description: 'Return versions with a version number lower than this one',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @Max(2147483647)
  before_version?: number;
}

/** One immutable result version (feature-92 FR-013). */
export class PlacementResultVersionResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty({ minimum: 1 }) version_no!: number;
  @ApiProperty({ format: 'uuid' }) outcome_id!: string;
  @ApiProperty({ enum: PLACEMENT_OUTCOME_KINDS })
  outcome_kind!: PlacementOutcomeKind;
  @ApiProperty({ enum: PLACEMENT_RESULT_BASES }) basis!: PlacementResultBasis;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  appeal_id!: string | null;
  @ApiProperty({
    enum: PLACEMENT_RESULT_APPEAL_DECISIONS,
    nullable: true,
    type: String,
  })
  appeal_decision!: PlacementResultAppealDecision | null;
  @ApiProperty() reason!: string;
  @ApiProperty({ format: 'uuid' }) published_by!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  supersedes!: string | null;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

/** One immutable appeal record (feature-92 FR-013). */
export class PlacementResultAppealResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) placement_id!: string;
  @ApiProperty({ format: 'uuid' }) result_version_id!: string;
  @ApiProperty() grounds!: string;
  @ApiProperty({ format: 'uuid' }) opened_by!: string;
  @ApiProperty() intent_id!: string;
  @ApiProperty({ type: String, format: 'date-time' }) created_at!: Date;
}

export class PlacementResultHistoryResponseDto {
  @ApiProperty({ type: [PlacementResultVersionResponseDto] })
  items!: PlacementResultVersionResponseDto[];
  @ApiProperty({
    minimum: 1,
    nullable: true,
    type: Number,
    description: 'Pass as before_version for the next page',
  })
  next_before_version!: number | null;
}

/** What the award/grade projection may read now, and why (feature-92 FR-013). */
export class PlacementResultProjectionResponseDto {
  @ApiProperty({ enum: PLACEMENT_RESULT_PROJECTION_STATES })
  state!: PlacementResultProjectionState;
  @ApiProperty({ type: PlacementResultVersionResponseDto, nullable: true })
  result!: PlacementResultVersionResponseDto | null;
}
