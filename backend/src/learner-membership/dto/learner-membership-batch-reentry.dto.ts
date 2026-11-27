import { ApiProperty } from '@nestjs/swagger';

/**
 * Response shapes of the feature-22 batch and re-entry routes (FR-010,
 * FR-013, FR-016). Request bodies stay in learner-membership.dto.ts (owned by
 * the core group); these classes only document what the services return.
 * Every identifier is opaque; no learner name, reason or evidence payload is
 * projected here.
 */

export const LEARNER_MEMBERSHIP_BATCH_ITEM_OUTCOMES = [
  'succeeded',
  'failed',
  'skipped',
] as const;
export type LearnerMembershipBatchItemOutcome =
  (typeof LEARNER_MEMBERSHIP_BATCH_ITEM_OUTCOMES)[number];

/** Closed reason classes of a failed batch item (FR-010; never free text). */
export const LEARNER_MEMBERSHIP_BATCH_REASON_CLASSES = [
  'capacity',
  'cohort_unavailable',
  'conflict',
  'no_active_membership',
  'decision_not_approved',
  'decision_superseded',
  'already_applied',
  'refused',
] as const;

/** Batch status derived only from stored item outcomes. */
export const LEARNER_MEMBERSHIP_BATCH_STATUSES = [
  'interrupted',
  'completed',
  'completed_with_failures',
] as const;

export class LearnerMembershipBatchItemResultDto {
  @ApiProperty({ format: 'uuid' })
  decision_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Stable per-item intent, reused on every resume',
  })
  item_intent_id!: string;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description:
      'Server effect id (the membership the item produced); null until the item succeeded or was skipped as already applied',
  })
  effect_id!: string | null;

  @ApiProperty({
    enum: LEARNER_MEMBERSHIP_BATCH_ITEM_OUTCOMES,
    nullable: true,
    description:
      'null: not yet applied (the batch was interrupted before this item)',
  })
  outcome!: LearnerMembershipBatchItemOutcome | null;

  @ApiProperty({
    type: String,
    enum: LEARNER_MEMBERSHIP_BATCH_REASON_CLASSES,
    nullable: true,
  })
  outcome_reason!: string | null;
}

export class LearnerMembershipBatchCountsDto {
  @ApiProperty({ minimum: 0 })
  succeeded!: number;

  @ApiProperty({ minimum: 0 })
  failed!: number;

  @ApiProperty({
    minimum: 0,
    description: 'Already applied through an earlier batch; no second effect',
  })
  skipped!: number;

  @ApiProperty({
    minimum: 0,
    description: 'Items without an outcome; a resume re-runs exactly these',
  })
  not_applied!: number;
}

export class LearnerMembershipBatchResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: LEARNER_MEMBERSHIP_BATCH_STATUSES })
  status!: string;

  @ApiProperty({ type: [LearnerMembershipBatchItemResultDto], maxItems: 100 })
  items!: LearnerMembershipBatchItemResultDto[];

  @ApiProperty({ type: LearnerMembershipBatchCountsDto })
  counts!: LearnerMembershipBatchCountsDto;

  @ApiProperty({
    enum: [0],
    description:
      'Always 0: a new-period invoice is a separate finance command, never a batch side effect',
  })
  invoices_created!: 0;
}

export class LearnerMembershipBatchSummaryDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: LEARNER_MEMBERSHIP_BATCH_STATUSES })
  status!: string;

  @ApiProperty({ minimum: 1, maximum: 100 })
  item_count!: number;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;
}

export class LearnerMembershipBatchPageDto {
  @ApiProperty({ type: [LearnerMembershipBatchSummaryDto], maxItems: 100 })
  data!: LearnerMembershipBatchSummaryDto[];

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  next_cursor!: string | null;

  @ApiProperty({
    description:
      'True when this page is the last one (BP-PAGE-COMPLETENESS-001)',
  })
  complete!: boolean;
}

/** What a re-entry revalidated before it created the new membership (FR-016). */
export class LearnerMembershipReentryRevalidationDto {
  @ApiProperty({
    enum: ['verified'],
    description: 'Live learner of this school leaf',
  })
  identity!: 'verified';

  @ApiProperty({
    enum: ['verified'],
    description:
      'Prior membership, policy and cohort all belong to the caller leaf',
  })
  school!: 'verified';

  @ApiProperty({
    enum: ['verified'],
    description:
      'Target cohort is a published cohort version of a current period',
  })
  period!: 'verified';

  @ApiProperty({
    enum: ['verified'],
    description:
      'Counted from authoritative active memberships under a cohort lock',
  })
  capacity!: 'verified';

  @ApiProperty({
    enum: ['not_inherited'],
    description:
      'No guardian, payer, pickup or consent grant is copied; relationships are re-established through feature 21',
  })
  relationships!: 'not_inherited';
}

export class LearnerMembershipReentryResultDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  learner_id!: string;

  @ApiProperty({
    format: 'uuid',
    description: 'Referenced, never reopened or edited',
  })
  prior_membership_id!: string;

  @ApiProperty({ format: 'uuid', description: 'The new membership' })
  effect_id!: string;

  @ApiProperty({ format: 'uuid' })
  policy_version_id!: string;

  @ApiProperty({ format: 'uuid' })
  target_cohort_id!: string;

  @ApiProperty({ example: '2027-01-11' })
  effective_from!: string;

  @ApiProperty({ format: 'uuid' })
  intent_id!: string;

  @ApiProperty({ format: 'date-time' })
  created_at!: string;

  @ApiProperty({ type: LearnerMembershipReentryRevalidationDto })
  revalidation!: LearnerMembershipReentryRevalidationDto;
}
