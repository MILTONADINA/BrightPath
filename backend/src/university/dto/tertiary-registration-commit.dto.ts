import { ApiProperty } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/** Most courses one registration commit (and so one aggregate) can hold. */
export const MAX_COMMIT_COURSES = 20;

/**
 * FR-007 / FR-008 / BP-BLUEPRINT-0507-001: commit one registration aggregate for
 * one learner in one academic year and semester. The caller states the aggregate
 * version it validated against (base_version), an idempotency intent_id and the
 * explicit all_or_none flag.
 */
export class CommitTertiaryRegistrationDto {
  @ApiProperty({ description: 'Idempotency key for this commit intent' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  intent_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  student_id!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  academic_year_id!: string;

  @ApiProperty({ minimum: 1, maximum: 20 })
  @IsInt()
  @Min(1)
  @Max(20)
  semester!: number;

  @ApiProperty({
    maximum: 2147483647,
    description:
      'Number of registration aggregates the caller validated against for this learner, year and semester',
    minimum: 0,
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description:
      'Course offerings requested together; all_or_none decides whether a full course refuses the whole intent',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_COMMIT_COURSES)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  offering_ids!: string[];

  @ApiProperty({
    type: Boolean,
    description:
      'Explicit all-or-none flag (FR-008). true: any full course returns 409 with per-course diagnostics and commits nothing. false: only courses with a free seat commit and every requested course gets a persisted per-course outcome, so a partial schedule never reads as complete.',
  })
  @IsBoolean()
  all_or_none!: boolean;
}

/** One requested course's persisted outcome (FR-007). */
export class TertiaryRegistrationCourseOutcomeDto {
  @ApiProperty({ format: 'uuid' })
  offering_id!: string;

  @ApiProperty({ enum: ['committed', 'not_committed'] })
  outcome!: 'committed' | 'not_committed';

  @ApiProperty({
    enum: ['capacity_full', 'committed_nothing'],
    nullable: true,
    type: String,
    description: 'Typed reason for a not-committed course; null when committed',
  })
  reason!: 'capacity_full' | 'committed_nothing' | null;
}

export class TertiaryRegistrationReservationDto {
  @ApiProperty({ format: 'uuid' })
  offering_id!: string;

  @ApiProperty({ enum: ['reserved'] })
  outcome!: 'reserved';
}

/** A conditional exact-money obligation identity; never a paid status. */
export class TertiaryRegistrationFeeObligationDto {
  @ApiProperty({ format: 'uuid' })
  obligation_id!: string;

  @ApiProperty({ format: 'uuid' })
  offering_id!: string;

  @ApiProperty({ description: 'Exact Decimal amount as a string' })
  amount!: string;

  @ApiProperty({ description: 'ISO 4217 code; one currency per registration' })
  currency!: string;

  @ApiProperty({ enum: ['conditional'] })
  status!: 'conditional';
}

export class TertiaryRegistrationFeeOutcomeDto {
  @ApiProperty({
    enum: ['no_approved_fee_policy', 'not_required', 'obligation_recorded'],
  })
  decision!: 'no_approved_fee_policy' | 'not_required' | 'obligation_recorded';

  @ApiProperty({ type: [TertiaryRegistrationFeeObligationDto] })
  obligations!: TertiaryRegistrationFeeObligationDto[];
}

/** FR-007 / FR-008 / US-88.5 response: truthful per-course and fee outcome. */
export class TertiaryRegistrationCommitResponseDto {
  @ApiProperty({ enum: ['committed', 'partial', 'replayed'] })
  status!: 'committed' | 'partial' | 'replayed';

  @ApiProperty({ enum: ['committed', 'partial'] })
  aggregate_status!: 'committed' | 'partial';

  @ApiProperty({ format: 'uuid' })
  aggregate_id!: string;

  @ApiProperty({ format: 'uuid' })
  organization_id!: string;

  @ApiProperty({ minimum: 0 })
  base_version!: number;

  @ApiProperty()
  all_or_none!: boolean;

  @ApiProperty({
    description: 'True only when every requested course was committed',
  })
  complete!: boolean;

  @ApiProperty({ type: [TertiaryRegistrationReservationDto] })
  reservations!: TertiaryRegistrationReservationDto[];

  @ApiProperty({ type: [TertiaryRegistrationCourseOutcomeDto] })
  course_outcomes!: TertiaryRegistrationCourseOutcomeDto[];

  @ApiProperty({ type: TertiaryRegistrationFeeOutcomeDto })
  fee!: TertiaryRegistrationFeeOutcomeDto;
}
