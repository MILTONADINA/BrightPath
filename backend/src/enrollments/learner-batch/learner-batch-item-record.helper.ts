import { Prisma, PrismaClient } from '@prisma/client';
import { LEARNER_BATCH_OUTCOMES } from './learner-batch.constants';
import { writeLearnerBatchAudit } from './learner-batch-audit.helper';
import type {
  LearnerBatchItemContext,
  LearnerBatchItemDecision,
} from './learner-batch-item-commit.helper';
import { LEARNER_BATCH_POLICY_VERSION } from './learner-batch-item-commit.helper';

/** Prisma column holding the per-outcome counter on learner_batches. */
const COUNTER_BY_OUTCOME: Record<string, string> = {
  [LEARNER_BATCH_OUTCOMES.COMMITTED]: 'committed_count',
  [LEARNER_BATCH_OUTCOMES.REJECTED]: 'rejected_count',
  [LEARNER_BATCH_OUTCOMES.CONFLICTED]: 'conflicted_count',
  [LEARNER_BATCH_OUTCOMES.INDETERMINATE]: 'indeterminate_count',
};

type ItemKey = { item_index: number };

/**
 * Persist one item's terminal outcome. The item update is a compare-and-set
 * on `outcome = 'pending'`, so the outcome, the effect and the counters move
 * together exactly once; a lost CAS rolls the caller's transaction back.
 */
export async function recordLearnerBatchItemOutcome(
  tx: Prisma.TransactionClient,
  ctx: LearnerBatchItemContext,
  item: ItemKey,
  decision: LearnerBatchItemDecision,
): Promise<void> {
  const decidedAt = new Date();
  const updated = await tx.learner_batch_items.updateMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      batch_id: ctx.batchId,
      item_index: item.item_index,
      outcome: LEARNER_BATCH_OUTCOMES.PENDING,
    },
    data: {
      outcome: decision.outcome,
      error_code: decision.error_code,
      policy_version:
        ctx.policyVersion ??
        (ctx.learnerOnly ? 'learner-only:v2' : LEARNER_BATCH_POLICY_VERSION),
      capacity_snapshot: decision.capacity_snapshot ?? Prisma.DbNull,
      effect_id: decision.effect_id,
      student_id: decision.student_id,
      enrollment_id: decision.enrollment_id,
      decided_at: decidedAt,
      updated_at: decidedAt,
    },
  });
  if (updated.count !== 1) {
    throw new Error('Learner batch item is no longer pending');
  }
  await bumpBatchCounters(tx, ctx, item.item_index, decision.outcome);
  await writeLearnerBatchAudit(tx, {
    tenantId: ctx.tenantId,
    organizationId: ctx.organizationId,
    actorId: ctx.actorId,
    batchId: ctx.batchId,
    action: 'learner_batch.committed_item',
    details: {
      item_index: item.item_index,
      outcome: decision.outcome,
      error_code: decision.error_code,
      effect_id: decision.effect_id,
    },
  });
}

async function bumpBatchCounters(
  tx: Prisma.TransactionClient,
  ctx: LearnerBatchItemContext,
  itemIndex: number,
  outcome: string,
): Promise<void> {
  const counter = COUNTER_BY_OUTCOME[outcome];
  await tx.learner_batches.updateMany({
    where: {
      id: ctx.batchId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    },
    data: {
      pending_count: { decrement: 1 },
      ...(counter ? { [counter]: { increment: 1 } } : {}),
      next_item_index: itemIndex + 1,
      updated_at: new Date(),
    },
  });
}

/**
 * Outside the item transaction: mark a still-pending item after its
 * transaction failed. Contention (rolled back, nothing applied) is
 * `conflicted`; any other failure is `indeterminate` and is never retried
 * blindly (OPS alert: indeterminate older than 1 hour). The CAS on `pending`
 * means an item whose transaction did commit keeps its committed outcome.
 */
export async function markLearnerBatchItemFailure(
  prisma: Pick<PrismaClient, '$transaction'>,
  ctx: LearnerBatchItemContext,
  itemIndex: number,
  outcome: string,
  errorCode: string,
  capacitySnapshot?: Prisma.InputJsonValue | null,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const now = new Date();
    const updated = await tx.learner_batch_items.updateMany({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        batch_id: ctx.batchId,
        item_index: itemIndex,
        outcome: LEARNER_BATCH_OUTCOMES.PENDING,
      },
      data: {
        outcome,
        error_code: errorCode,
        ...(capacitySnapshot === undefined
          ? {}
          : { capacity_snapshot: capacitySnapshot ?? Prisma.DbNull }),
        policy_version:
          ctx.policyVersion ??
          (ctx.learnerOnly ? 'learner-only:v2' : LEARNER_BATCH_POLICY_VERSION),
        decided_at: now,
        updated_at: now,
      },
    });
    if (updated.count === 1) {
      await bumpBatchCounters(tx, ctx, itemIndex, outcome);
    }
  });
}
