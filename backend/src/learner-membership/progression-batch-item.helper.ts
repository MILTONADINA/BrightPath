import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { writeLearnerMembershipAudit } from './learner-membership-audit.helper';
import {
  decisionNotApproved,
  decisionSuperseded,
  mapTransitionWriteError,
  transitionConflict,
} from './learner-membership-errors.helper';
import type { LearnerMembershipScope } from './learner-membership-scope.service';
import {
  applyDecisionEffect,
  loadPolicyInForce,
  evidenceGaps,
} from './learner-membership-transition.helper';
import { evidenceIncomplete } from './learner-membership-errors.helper';

/** Per-item outcome reason classes reported in the batch result (FR-010). */
const REASON_CLASS: Partial<Record<ErrorCode, string>> = {
  [ErrorCode.PROGRESSION_CAPACITY_EXCEEDED]: 'capacity',
  [ErrorCode.PROGRESSION_COHORT_UNAVAILABLE]: 'cohort_unavailable',
  [ErrorCode.PROGRESSION_TRANSITION_CONFLICT]: 'conflict',
  [ErrorCode.PROGRESSION_MEMBERSHIP_NOT_ACTIVE]: 'no_active_membership',
  [ErrorCode.PROGRESSION_DECISION_NOT_APPROVED]: 'decision_not_approved',
  [ErrorCode.PROGRESSION_DECISION_SUPERSEDED]: 'decision_superseded',
  [ErrorCode.PROGRESSION_POLICY_NOT_CURRENT]: 'stale_policy',
  [ErrorCode.PROGRESSION_POLICY_MISSING]: 'policy_missing',
  [ErrorCode.PROGRESSION_EVIDENCE_INCOMPLETE]: 'evidence_incomplete',
};

export function reasonClassFor(error: DomainException): string {
  return REASON_CLASS[error.code] ?? 'refused';
}

/** Stored reason of an item whose decision an earlier batch already applied. */
export const ALREADY_APPLIED = 'already_applied';

/** Correction outcomes after which a decision may no longer take effect. */
const SUPERSEDING_OUTCOMES = ['revoked', 'amended'];

export type BatchItemResult = 'succeeded' | 'failed' | 'skipped';
export type BatchItemRef = {
  id: string;
  item_intent_id: string;
  decision_id: string;
};

/**
 * Applies one batch item in its own transaction under its stable
 * `item_intent_id` (FR-010, FR-013). An item that already has an outcome is
 * never re-applied. A decision already applied by an earlier batch is
 * recorded as `skipped` with that earlier effect id (no second membership).
 * A domain refusal (capacity, conflict, missing approval, a later revoking or
 * amending correction or appeal) is recorded as that item's own failure in a
 * separate transaction: the remainder is never defaulted, no other cohort is
 * chosen and no other item is touched. Any other error propagates and leaves
 * the item without an outcome, so a resume re-runs exactly that item under the
 * same identity. No invoice or finance row is created or read here: a
 * new-period invoice is a separate finance command (BLUEPRINT.md 7.6).
 */
export async function applyBatchItem(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  item: BatchItemRef,
): Promise<BatchItemResult> {
  try {
    return await withNaturalKeyLock(
      prisma,
      'progression-batch-item',
      [scope.tenantId, item.item_intent_id],
      (tx) => applyInTx(tx, scope, item),
    );
  } catch (error) {
    const mapped = mapTransitionWriteError(error);
    if (!(mapped instanceof DomainException)) throw error;
    return recordItemFailure(prisma, scope, item, reasonClassFor(mapped));
  }
}

async function applyInTx(
  tx: Prisma.TransactionClient,
  scope: LearnerMembershipScope,
  item: BatchItemRef,
): Promise<BatchItemResult> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const current = await tx.progression_batch_items.findFirst({
    where: { ...where, id: item.id },
    select: { outcome: true },
  });
  if (!current || current.outcome !== null) return 'skipped';

  const decision = await tx.progression_decisions.findFirst({
    where: { ...where, id: item.decision_id },
    select: {
      id: true,
      kind: true,
      status: true,
      learner_id: true,
      source_membership_id: true,
      target_cohort_id: true,
      effective_from: true,
      policy_version_id: true,
      evidence_components: true,
    },
  });
  if (!decision) throw decisionNotApproved();

  if (decision.status === 'effective') {
    const earlier = await tx.progression_batch_items.findFirst({
      where: { ...where, decision_id: decision.id, outcome: 'succeeded' },
      select: { effect_id: true },
    });
    if (!earlier?.effect_id) throw decisionNotApproved();
    await settleItem(tx, scope, item, 'skipped', earlier.effect_id);
    return 'skipped';
  }
  if (decision.status !== 'approved' || !decision.source_membership_id)
    throw decisionNotApproved();

  const superseding = await tx.progression_decision_corrections.count({
    where: {
      ...where,
      decision_id: decision.id,
      outcome: { in: SUPERSEDING_OUTCOMES },
    },
  });
  if (superseding > 0) throw decisionSuperseded();

  const policy = await loadPolicyInForce(
    tx,
    scope,
    decision.policy_version_id,
    decision.effective_from,
  );
  const components = decision.evidence_components;
  const approvedKeys = Array.isArray(components)
    ? components.flatMap((component) =>
        component &&
        typeof component === 'object' &&
        !Array.isArray(component) &&
        typeof component.key === 'string' &&
        typeof component.state === 'string'
          ? [{ key: component.key, state: component.state }]
          : [],
      )
    : [];
  if (evidenceGaps(policy.requiredEvidence, approvedKeys).length)
    throw evidenceIncomplete();

  const effect = await applyDecisionEffect(tx, scope, {
    id: decision.id,
    kind: decision.kind,
    learnerId: decision.learner_id,
    sourceMembershipId: decision.source_membership_id,
    targetCohortId: decision.target_cohort_id,
    effectiveFrom: decision.effective_from,
  });
  const applied = await tx.progression_decisions.updateMany({
    where: { ...where, id: decision.id, status: 'approved' },
    data: { status: 'effective', result_membership_id: effect.effectId },
  });
  if (applied.count !== 1) throw transitionConflict();
  await settleItem(tx, scope, item, 'succeeded', effect.effectId);
  return 'succeeded';
}

/** Compare-and-set of the item outcome plus its audit fact, in the caller's transaction. */
async function settleItem(
  tx: Prisma.TransactionClient,
  scope: LearnerMembershipScope,
  item: BatchItemRef,
  outcome: 'succeeded' | 'skipped',
  effectId: string,
): Promise<void> {
  // A skip is stored as `succeeded` + reason `already_applied` (the stored
  // outcome vocabulary is succeeded/failed); the report projects it as skipped.
  const settled = await tx.progression_batch_items.updateMany({
    where: {
      id: item.id,
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      outcome: null,
    },
    data: {
      outcome: 'succeeded',
      outcome_reason: outcome === 'skipped' ? ALREADY_APPLIED : null,
      effect_id: effectId,
      applied_at: new Date(),
    },
  });
  if (settled.count !== 1) throw transitionConflict();
  const event =
    outcome === 'succeeded'
      ? 'progression.batch.item.applied'
      : 'progression.batch.item.skipped';
  await writeLearnerMembershipAudit(
    tx,
    scope,
    event,
    'ProgressionBatchItem',
    item.id,
    {
      decision_id: item.decision_id,
      item_intent_id: item.item_intent_id,
      effect_id: effectId,
    },
  );
}

async function recordItemFailure(
  prisma: PrismaService,
  scope: LearnerMembershipScope,
  item: BatchItemRef,
  reasonClass: string,
): Promise<BatchItemResult> {
  return withNaturalKeyLock(
    prisma,
    'progression-batch-item',
    [scope.tenantId, item.item_intent_id],
    async (tx) => {
      const failed = await tx.progression_batch_items.updateMany({
        where: {
          id: item.id,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          outcome: null,
        },
        data: {
          outcome: 'failed',
          outcome_reason: reasonClass,
          applied_at: new Date(),
        },
      });
      if (failed.count !== 1) return 'skipped';
      await writeLearnerMembershipAudit(
        tx,
        scope,
        'progression.batch.item.failed',
        'ProgressionBatchItem',
        item.id,
        {
          decision_id: item.decision_id,
          item_intent_id: item.item_intent_id,
          reason_class: reasonClass,
        },
      );
      return 'failed';
    },
  );
}

/** Batch status derived only from stored item outcomes (no process memory). */
export function batchStatusFrom(outcomes: readonly (string | null)[]): string {
  if (outcomes.some((outcome) => outcome === null)) return 'interrupted';
  if (outcomes.some((outcome) => outcome === 'failed'))
    return 'completed_with_failures';
  return 'completed';
}

type ItemView = {
  decision_id: string;
  item_intent_id: string;
  effect_id: string | null;
  outcome: string | null;
  outcome_reason: string | null;
};

/** Mixed-outcome report of one batch, from stored rows only. */
export function batchReport(batchId: string, stored: ItemView[]) {
  const items = stored.map((item) =>
    item.outcome === 'succeeded' && item.outcome_reason === ALREADY_APPLIED
      ? { ...item, outcome: 'skipped' }
      : item,
  );
  const count = (outcome: string | null) =>
    items.filter((item) => item.outcome === outcome).length;
  return {
    id: batchId,
    status: batchStatusFrom(stored.map((item) => item.outcome)),
    items,
    counts: {
      succeeded: count('succeeded'),
      failed: count('failed'),
      skipped: count('skipped'),
      not_applied: count(null),
    },
    invoices_created: 0 as const,
  };
}
