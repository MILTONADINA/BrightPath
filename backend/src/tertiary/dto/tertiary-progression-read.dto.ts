import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PROGRESSION_KINDS } from '../tertiary-policy-bodies.helper';
import { TertiaryPageQueryDto, TertiarySchoolDto } from './tertiary-base.dto';

/** Lineage state of a decision: the latest version, or one a correction replaced. */
export const TERTIARY_DECISION_LINEAGE = ['CURRENT', 'SUPERSEDED'] as const;
export type TertiaryDecisionLineage =
  (typeof TERTIARY_DECISION_LINEAGE)[number];

/** Appeal WINDOW only: no appeal-lodging operation exists yet (open question). */
export const TERTIARY_APPEAL_WINDOW = ['WINDOW_OPEN', 'WINDOW_CLOSED'] as const;

export const TERTIARY_DEFERRAL_KINDS = ['DEFERRAL', 'REINSTATEMENT'] as const;

/** Minimal ordinary state of one deferral record (never the reason). */
export const TERTIARY_DEFERRAL_STATES = [
  'DEFERRED',
  'REINSTATED',
  'REFUSED',
  'REINSTATEMENT',
] as const;

export class TertiaryProgressionDecisionListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({
    maxLength: 128,
    description: 'Exact learner reference',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref?: string;

  @ApiPropertyOptional({ enum: PROGRESSION_KINDS })
  @IsOptional()
  @IsIn([...PROGRESSION_KINDS])
  kind?: (typeof PROGRESSION_KINDS)[number];

  @ApiPropertyOptional({
    enum: TERTIARY_DECISION_LINEAGE,
    description:
      'CURRENT (latest version) or SUPERSEDED (replaced by a correction)',
  })
  @IsOptional()
  @IsIn([...TERTIARY_DECISION_LINEAGE])
  status?: TertiaryDecisionLineage;
}

export class TertiaryDeferralListQueryDto extends TertiaryPageQueryDto {
  @ApiPropertyOptional({
    maxLength: 128,
    description: 'Exact learner reference',
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  learner_ref?: string;

  @ApiPropertyOptional({ enum: TERTIARY_DEFERRAL_KINDS })
  @IsOptional()
  @IsIn([...TERTIARY_DEFERRAL_KINDS])
  kind?: (typeof TERTIARY_DEFERRAL_KINDS)[number];
}

export class TertiaryDeferralConsequencesQueryDto extends TertiarySchoolDto {}

/** Allowlisted evidence keys only; the stored evidence payload is never returned. */
export class TertiaryProgressionEvidenceSummaryView {
  @ApiProperty({ type: String, nullable: true })
  calculation_version!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Calculated value as recorded (string; never recomputed)',
  })
  calculated_value!: string | null;

  @ApiProperty({ type: String, nullable: true })
  source_ref!: string | null;
}

export class TertiaryProgressionDecisionItemView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() learner_ref!: string;
  @ApiProperty({ enum: PROGRESSION_KINDS }) kind!: string;
  @ApiProperty() outcome_code!: string;
  @ApiProperty({ format: 'uuid' }) rule_version_id!: string;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Version number of the approved standing rule decided under',
  })
  rule_version_no!: number | null;

  @ApiProperty() calculation_version!: string;

  @ApiProperty({ type: TertiaryProgressionEvidenceSummaryView })
  evidence_summary!: TertiaryProgressionEvidenceSummaryView;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'School-local date',
  })
  support_start!: string | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'School-local date',
  })
  support_end!: string | null;

  @ApiProperty() notice_ref!: string;
  @ApiProperty({ type: String, format: 'date-time' }) appeal_until!: string;
  @ApiProperty({ enum: TERTIARY_APPEAL_WINDOW }) appeal_state!: string;
  @ApiProperty() version_no!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  superseded_by_id!: string | null;

  @ApiProperty({ enum: TERTIARY_DECISION_LINEAGE }) status!: string;
  @ApiProperty({ type: String, format: 'date-time' }) decided_at!: string;
}

/** Presentation hint only: every route re-checks its own capability. */
export class TertiaryProgressionActionsView {
  @ApiProperty() decide!: boolean;
  @ApiProperty() discontinue!: boolean;
}

export class TertiaryProgressionDecisionPageView {
  @ApiProperty({ type: [TertiaryProgressionDecisionItemView] })
  data!: TertiaryProgressionDecisionItemView[];

  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'Pass as `after` for the next page. A page may be shorter than `limit` while this is set.',
  })
  next_cursor!: string | null;

  @ApiProperty({ type: TertiaryProgressionActionsView })
  actions!: TertiaryProgressionActionsView;
}

export class TertiaryDeferralItemView {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty() learner_ref!: string;
  @ApiProperty({ enum: TERTIARY_DEFERRAL_KINDS }) kind!: string;
  @ApiProperty({ enum: ['APPROVED', 'REFUSED'] }) outcome!: string;
  @ApiProperty({ enum: TERTIARY_DEFERRAL_STATES }) state!: string;
  @ApiProperty({ description: 'School-local date' }) effective_from!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'School-local date',
  })
  effective_to!: string | null;

  @ApiProperty() version_no!: number;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  supersedes_id!: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  superseded_by_id!: string | null;
}

/** Presentation hint only: every route re-checks its own capability. */
export class TertiaryDeferralActionsView {
  @ApiProperty() decide!: boolean;
  @ApiProperty({
    description: 'Caller holds the separate protected-reason grant',
  })
  read_reason!: boolean;
}

export class TertiaryDeferralPageView {
  @ApiProperty({ type: [TertiaryDeferralItemView] })
  data!: TertiaryDeferralItemView[];

  @ApiProperty({ type: String, nullable: true })
  next_cursor!: string | null;

  @ApiProperty({ type: TertiaryDeferralActionsView })
  actions!: TertiaryDeferralActionsView;
}

export class TertiaryDeferralConsequencesView {
  @ApiProperty({ format: 'uuid' }) deferral_id!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'Consequences copied from the approved policy at decision time',
  })
  consequences!: Record<string, unknown>;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description: 'Revalidation receipt; present on a reinstatement only',
  })
  revalidation!: Record<string, unknown> | null;
}
