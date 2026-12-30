import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/**
 * Request bodies and queries of the progression operations of feature 22
 * (FR-002). Tenant, school and actor are never body fields: they come from the
 * verified principal and the capability grant (FR-001). Scores, attendance,
 * balances and model outputs have no field here: a decision is the human
 * `kind` plus bound references, never a computed outcome (FR-009, FR-012).
 */

export const LEARNER_MEMBERSHIP_DECISION_KINDS = [
  'promote',
  'repeat',
  'graduate',
] as const;
export type LearnerMembershipDecisionKind =
  (typeof LEARNER_MEMBERSHIP_DECISION_KINDS)[number];

export const LEARNER_MEMBERSHIP_APPLY_MODES = ['immediate', 'batch'] as const;
export type LearnerMembershipApplyMode =
  (typeof LEARNER_MEMBERSHIP_APPLY_MODES)[number];

export const LEARNER_MEMBERSHIP_EVIDENCE_STATES = [
  'approved',
  'unpublished',
  'contested',
  'missing',
] as const;

const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;
const REF = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,199}$/;
const COMPONENT_KEY = /^[a-z][a-z0-9_.-]{0,63}$/;

export class LearnerMembershipEvidenceComponentDto {
  @ApiProperty({
    description: 'Component key named by the policy version',
    example: 'final_results',
  })
  @IsString()
  @Matches(COMPONENT_KEY)
  key!: string;

  @ApiProperty({ enum: LEARNER_MEMBERSHIP_EVIDENCE_STATES })
  @IsIn(LEARNER_MEMBERSHIP_EVIDENCE_STATES)
  state!: (typeof LEARNER_MEMBERSHIP_EVIDENCE_STATES)[number];

  @ApiProperty({
    description: 'Opaque reference to the evidence version',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  version_ref!: string;
}

export class LearnerMembershipEvidenceDto {
  @ApiProperty({
    description: 'Opaque reference to the frozen evidence snapshot',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  snapshot_ref!: string;

  @ApiProperty({ type: [LearnerMembershipEvidenceComponentDto], maxItems: 50 })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => LearnerMembershipEvidenceComponentDto)
  components!: LearnerMembershipEvidenceComponentDto[];
}

export class LearnerMembershipDecisionDto {
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_DECISION_KINDS })
  @IsIn(LEARNER_MEMBERSHIP_DECISION_KINDS)
  kind!: LearnerMembershipDecisionKind;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    format: 'uuid',
    description:
      'The active membership this decision transitions from (compare-and-set: a membership changed meanwhile is a conflict)',
  })
  @IsUUID()
  source_membership_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Approved progression policy version in force',
  })
  @IsUUID()
  policy_version_id!: string;

  @ApiProperty({ type: LearnerMembershipEvidenceDto })
  @ValidateNested()
  @Type(() => LearnerMembershipEvidenceDto)
  evidence!: LearnerMembershipEvidenceDto;

  @ApiProperty({
    description: 'Reason for the decision (restricted projection)',
    minLength: 3,
    maxLength: 2000,
  })
  @IsString()
  @Length(3, 2000)
  reason!: string;

  @ApiProperty({
    description: 'School-local effective date (YYYY-MM-DD)',
    example: '2027-01-11',
  })
  @IsDateString({ strict: true })
  @Matches(LOCAL_DATE)
  effective_from!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Published target cohort version (promote and repeat only)',
  })
  @ValidateIf((dto: LearnerMembershipDecisionDto) => dto.kind !== 'graduate')
  @IsUUID()
  target_cohort_id?: string;

  @ApiProperty({
    description: 'Opaque reference to the notice issued under the policy',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  notice_ref!: string;

  @ApiProperty({
    description: 'Opaque reference to the appeal route stated in the notice',
    maxLength: 200,
  })
  @IsString()
  @Matches(REF)
  appeal_ref!: string;

  @ApiProperty({
    enum: LEARNER_MEMBERSHIP_APPLY_MODES,
    description: 'immediate: effective now; batch: approved for a later batch',
  })
  @IsIn(LEARNER_MEMBERSHIP_APPLY_MODES)
  apply_mode!: LearnerMembershipApplyMode;

  @ApiProperty({
    format: 'uuid',
    description: 'Client intent id (ZERO_OR_ONE)',
  })
  @IsUUID()
  intent_id!: string;
}

export const LEARNER_MEMBERSHIP_CORRECTION_KINDS = [
  'correction',
  'appeal_outcome',
] as const;
export const LEARNER_MEMBERSHIP_CORRECTION_OUTCOMES = [
  'upheld',
  'revoked',
  'amended',
] as const;

export class LearnerMembershipCorrectionDto {
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_CORRECTION_KINDS })
  @IsIn(LEARNER_MEMBERSHIP_CORRECTION_KINDS)
  kind!: (typeof LEARNER_MEMBERSHIP_CORRECTION_KINDS)[number];

  @ApiProperty({ enum: LEARNER_MEMBERSHIP_CORRECTION_OUTCOMES })
  @IsIn(LEARNER_MEMBERSHIP_CORRECTION_OUTCOMES)
  outcome!: (typeof LEARNER_MEMBERSHIP_CORRECTION_OUTCOMES)[number];

  @ApiProperty({ minLength: 3, maxLength: 2000 })
  @IsString()
  @Length(3, 2000)
  reason!: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'A later decision that carries the corrected outcome',
  })
  @IsOptional()
  @IsUUID()
  replacement_decision_id?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LearnerMembershipReentryDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  learner_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Prior membership that ended by withdrawal or graduation',
  })
  @IsUUID()
  prior_membership_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Approved progression policy version in force',
  })
  @IsUUID()
  policy_version_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Published target cohort version',
  })
  @IsUUID()
  target_cohort_id!: string;

  @ApiProperty({ example: '2027-01-11' })
  @IsDateString({ strict: true })
  @Matches(LOCAL_DATE)
  effective_from!: string;

  @ApiProperty({ minLength: 3, maxLength: 2000 })
  @IsString()
  @Length(3, 2000)
  reason!: string;

  @ApiProperty({ maxLength: 200 })
  @IsString()
  @Matches(REF)
  notice_ref!: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LearnerMembershipBatchItemDto {
  @ApiProperty({
    format: 'uuid',
    description: 'Approved decision (apply_mode=batch) of this school',
  })
  @IsUUID()
  decision_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable per-item intent id, reused on resume',
  })
  @IsUUID()
  item_intent_id!: string;
}

export class LearnerMembershipBatchDto {
  @ApiProperty({
    type: [LearnerMembershipBatchItemDto],
    minItems: 1,
    maxItems: 100,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique((item: LearnerMembershipBatchItemDto) => item.decision_id)
  @ValidateNested({ each: true })
  @Type(() => LearnerMembershipBatchItemDto)
  items!: LearnerMembershipBatchItemDto[];

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  intent_id!: string;
}

export class LearnerMembershipResumeDto {
  @ApiProperty({ format: 'uuid', description: 'Intent of this resume call' })
  @IsUUID()
  intent_id!: string;
}

/** Keyset page query: limit 1..100 (default 25) and an opaque cursor. */
export class LearnerMembershipPageQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 25 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Id of the last row of the previous page',
  })
  @IsOptional()
  @IsUUID()
  cursor?: string;
}

export class LearnerMembershipDecisionListQueryDto extends LearnerMembershipPageQueryDto {
  @ApiPropertyOptional({ enum: LEARNER_MEMBERSHIP_DECISION_KINDS })
  @IsOptional()
  @IsIn(LEARNER_MEMBERSHIP_DECISION_KINDS)
  kind?: LearnerMembershipDecisionKind;

  @ApiPropertyOptional({
    enum: ['effective', 'approved', 'pending_prerequisites'],
  })
  @IsOptional()
  @IsIn(['effective', 'approved', 'pending_prerequisites'])
  status?: string;
}

// ---------------------------------------------------------------- responses

export const LEARNER_MEMBERSHIP_DECISION_STATUSES = [
  'effective',
  'approved',
  'pending_prerequisites',
] as const;

/** One recorded decision as returned to staff (FR-002 response contract). */
export class LearnerMembershipDecisionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) learner_id!: string;
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_DECISION_KINDS }) kind!: string;
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_DECISION_STATUSES }) status!: string;
  @ApiProperty({ format: 'uuid' }) policy_version_id!: string;
  @ApiProperty() evidence_snapshot_ref!: string;
  @ApiProperty({ example: '2027-01-11', description: 'School-local date' })
  effective_from!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  target_cohort_id!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  source_membership_id!: string | null;
  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description:
      'Server effect id: the new membership, or the closed one on graduation; null while not effective',
  })
  effect_id!: string | null;
  @ApiProperty() notice_ref!: string;
  @ApiProperty() appeal_ref!: string;
  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'Restricted: only for the decider, the appeal reviewer and holders of progression.reasons.read',
  })
  reason!: string | null;
  @ApiProperty({ format: 'uuid' }) intent_id!: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LearnerMembershipDecisionPageDto {
  @ApiProperty({ type: [LearnerMembershipDecisionViewDto] })
  data!: LearnerMembershipDecisionViewDto[];
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) next_cursor!:
    string | null;
  @ApiProperty({ description: 'True when no further page exists' })
  complete!: boolean;
}

export class LearnerMembershipCorrectionViewDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) decision_id!: string;
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_CORRECTION_KINDS }) kind!: string;
  @ApiProperty({ enum: LEARNER_MEMBERSHIP_CORRECTION_OUTCOMES })
  outcome!: string;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  replacement_decision_id!: string | null;
  @ApiPropertyOptional({ format: 'uuid' }) intent_id?: string;
  @ApiProperty({ format: 'date-time' }) created_at!: string;
}

export class LearnerMembershipHistoryMembershipDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ format: 'uuid' }) cohort_id!: string;
  @ApiProperty({ format: 'uuid' }) period_id!: string;
  @ApiProperty({ enum: ['active', 'closed'] }) status!: string;
  @ApiProperty({
    nullable: true,
    type: String,
    enum: ['promoted', 'repeated', 'graduated', 'withdrawn', 'transferred_out'],
  })
  closed_reason!: string | null;
  @ApiProperty({ example: '2026-01-12' }) effective_from!: string;
  @ApiProperty({ nullable: true, type: String, example: '2027-01-10' })
  effective_to!: string | null;
  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  prior_membership_id!: string | null;
  @ApiProperty({ enum: ['decision', 'reentry', 'legacy', 'transfer_in'] })
  origin!: string;
}

export class LearnerMembershipHistoryDto {
  @ApiProperty({ type: [LearnerMembershipHistoryMembershipDto], maxItems: 100 })
  memberships!: LearnerMembershipHistoryMembershipDto[];
  @ApiProperty() memberships_complete!: boolean;
  @ApiProperty({ type: [LearnerMembershipDecisionViewDto] })
  decisions!: LearnerMembershipDecisionViewDto[];
  @ApiProperty({ type: [LearnerMembershipCorrectionViewDto], maxItems: 100 })
  corrections!: LearnerMembershipCorrectionViewDto[];
  @ApiProperty() corrections_complete!: boolean;
  @ApiProperty({ format: 'uuid', nullable: true, type: String }) next_cursor!:
    string | null;
  @ApiProperty() complete!: boolean;
}
