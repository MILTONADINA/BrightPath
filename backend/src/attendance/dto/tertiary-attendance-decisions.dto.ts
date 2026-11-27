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
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { TERTIARY_ELIGIBILITY_STATES } from '../../common/graph-tertiary-attendance-decisions-policy-helper';

/** Keyset page query shared by feature-86 lists (default 25, at most 100). */
export class TertiaryAttendanceDecisionPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Id of the last item of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class TertiaryProjectionQueryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Cohort (offering/unit) the sessions belong to',
  })
  @IsUUID()
  cohort_id!: string;
}

export class TertiaryProjectionViewDto {
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_id!: string;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'integer' } })
  status_counts!: Record<string, number>;
  @ApiProperty() denominator!: number;
  @ApiProperty() is_complete!: boolean;
  @ApiProperty({
    description: 'Changes whenever a commit or correction in scope changes',
  })
  projection_version!: string;
  @ApiProperty({
    nullable: true,
    enum: ['policy_missing'],
    description: 'Never an eligibility verdict',
  })
  signal!: 'policy_missing' | null;
}

export const TERTIARY_DECISION_KINDS = [
  'DECISION',
  'OVERRIDE',
  'CORRECTION',
] as const;

export class TertiaryRecordEligibilityDecisionDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() intent_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() learner_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() cohort_id!: string;
  @ApiProperty({ format: 'uuid' }) @IsUUID() exam_ref!: string;
  @ApiProperty({ minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  exam_version!: number;
  @ApiProperty({
    format: 'uuid',
    description: 'Approved ELIGIBILITY rule version',
  })
  @IsUUID()
  rule_id!: string;

  @ApiProperty({ description: 'The projection version the decider reviewed' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  projection_version!: string;

  @ApiProperty({
    maximum: 2147483647,
    minimum: 0,
    description: 'Current chain version (0 when none)',
  })
  @IsInt()
  @Min(0)
  @Max(2147483647)
  base_version!: number;

  @ApiProperty({ enum: TERTIARY_ELIGIBILITY_STATES })
  @IsIn(TERTIARY_ELIGIBILITY_STATES as unknown as string[])
  state!: (typeof TERTIARY_ELIGIBILITY_STATES)[number];

  @ApiProperty({ enum: TERTIARY_DECISION_KINDS })
  @IsIn(TERTIARY_DECISION_KINDS as unknown as string[])
  kind!: (typeof TERTIARY_DECISION_KINDS)[number];

  @ApiProperty({ maxLength: 2000 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional({ maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  notice_reference?: string;

  @ApiPropertyOptional({ format: 'date-time' })
  @IsOptional()
  @IsDateString()
  appeal_window_ends?: string;

  @ApiPropertyOptional({
    format: 'date-time',
    description: 'Required for OVERRIDE',
  })
  @IsOptional()
  @IsDateString()
  override_expires?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Required when base_version > 0',
  })
  @IsOptional()
  @IsUUID()
  supersedes_id?: string;
}

export class TertiaryEligibilityDecisionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ format: 'uuid' }) exam_ref!: string;
  @ApiProperty() exam_version!: number;
  @ApiProperty({ format: 'uuid' }) rule_id!: string;
  @ApiProperty() projection_version!: string;
  @ApiProperty({ nullable: true }) numerator!: number | null;
  @ApiProperty() denominator!: number;
  @ApiProperty() version_no!: number;
  @ApiProperty({ enum: TERTIARY_ELIGIBILITY_STATES }) state!: string;
  @ApiProperty({ enum: TERTIARY_DECISION_KINDS }) kind!: string;
  @ApiProperty() reason!: string;
  @ApiProperty({ type: String, nullable: true }) notice_reference!:
    string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  appeal_window_ends!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'date-time' })
  override_expires!: string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' })
  supersedes_id!: string | null;
  @ApiProperty({ format: 'uuid' }) decided_by!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class TertiaryPageMetaDto {
  @ApiProperty() limit!: number;
  @ApiProperty() hasMore!: boolean;
  @ApiProperty({ type: String, nullable: true }) nextCursor!: string | null;
}

export class TertiaryEligibilityHistoryPageDto {
  @ApiProperty({ type: [TertiaryEligibilityDecisionViewDto] })
  data!: TertiaryEligibilityDecisionViewDto[];
  @ApiProperty({ type: TertiaryPageMetaDto }) meta!: TertiaryPageMetaDto;
}

export class TertiaryExamEligibilityQueryDto {
  @ApiProperty({ format: 'uuid' }) @IsUUID() learner_id!: string;
  @ApiProperty({ minimum: 1, maximum: 2147483647 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  exam_version!: number;
  @ApiProperty({ format: 'uuid' }) @IsUUID() rule_id!: string;
}

export class TertiaryExamEligibilityViewDto {
  @ApiProperty({ format: 'uuid' }) exam_ref!: string;
  @ApiProperty() exam_version!: number;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ enum: TERTIARY_ELIGIBILITY_STATES }) state!: string;
  @ApiProperty({
    enum: [
      'decision',
      'not_required',
      'policy_missing',
      'no_decision',
      'exception',
    ],
  })
  source!: string;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) decision_id!:
    string | null;
  @ApiProperty({ type: String, nullable: true, format: 'uuid' }) exception_id!:
    string | null;
}
