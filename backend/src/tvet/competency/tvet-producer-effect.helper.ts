import {
  assertQualificationSubject,
  publishAssessorQualification,
} from './tvet-assessor-qualification.helper';
import { invalidateCompetencyOutcome } from './tvet-outcome-invalidation.helper';
import {
  requireProducerApprover,
  type NamedProducerApprovers,
  type ProducerContext,
  type ProducerStore,
  type ProducerTx,
} from './tvet-producer-governance.helper';
import type {
  ProducerFamily,
  ProducerSubmission,
} from './tvet-producer-submission.types';
import {
  assertPlacementRecordSource,
  publishPlacementRecord,
} from './tvet-placement-record.helper';
import { publishCompetencyRule } from './tvet-rule-publication.helper';

/** Draft-time refusal: the person the record concerns cannot draft it. */
export async function assertProducerDraft(
  tx: ProducerTx,
  ctx: ProducerContext,
  submission: ProducerSubmission,
): Promise<void> {
  if (submission.family === 'competency_assessor_qualifications')
    await assertQualificationSubject(tx, ctx, submission.input, [ctx.actorId]);
  if (submission.family === 'placement_records')
    await assertPlacementRecordSource(tx, ctx, submission.input, [ctx.actorId]);
}

/** Feature 91 FR-022 and feature 92 FR-018, ahead of the self-approval refusal:
 * a drafter nobody named (a one-person school) is told to name an approver. */
export async function assertProducerNamedDrafter<Tx extends ProducerTx>(
  ctx: ProducerContext,
  family: ProducerFamily,
  authorId: string,
  approvers: NamedProducerApprovers<Tx>,
  tx: Tx,
): Promise<void> {
  if (ctx.actorId !== authorId) return;
  if (
    family === 'competency_assessor_qualifications' ||
    family === 'placement_records'
  )
    // An empty author asks only whether this actor is named.
    await requireProducerApprover(ctx, family, '', approvers, tx);
}

export async function applyProducerEffect<Tx extends ProducerTx>(
  store: ProducerStore<Tx>,
  ctx: ProducerContext,
  stored: ProducerSubmission,
  approvers: NamedProducerApprovers<Tx>,
): Promise<void> {
  switch (stored.family) {
    case 'competency_rule_versions':
      await publishCompetencyRule(store, ctx, stored.input, approvers);
      return;
    case 'competency_outcome_invalidations':
      await invalidateCompetencyOutcome(store, ctx, stored.input, approvers);
      return;
    case 'competency_assessor_qualifications':
      await publishAssessorQualification(store, ctx, stored.input, approvers);
      return;
    case 'placement_records':
      await publishPlacementRecord(store, ctx, stored.input, approvers);
  }
}
