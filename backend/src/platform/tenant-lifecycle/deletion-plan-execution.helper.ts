import { Prisma } from '@prisma/client';
import { holdFor, type DeletionPlanWithItems } from './deletion-plan.helper';
import type {
  DeletionRetentionPolicy,
  DeletionStoreExecutorPort,
  DeletionStoreResult,
  LegalHoldReading,
} from './deletion-plan.ports';
import type { DeletionPlanState, DeletionStore } from './dto/deletion-plan.dto';

type Tx = Prisma.TransactionClient;
type PlanItem = DeletionPlanWithItems['items'][number];

/** Outcomes a resume may attempt again (the executor is idempotent per item id). */
const RESUMABLE = new Set(['not_started', 'failed', 'indeterminate']);

/**
 * The plan was computed against one counsel policy version; execution runs
 * only against that same version, otherwise a fresh dry run is required.
 */
export function policyStillMatches(
  plan: DeletionPlanWithItems,
  policy: DeletionRetentionPolicy | null,
): boolean {
  return (
    plan.purge_permitted &&
    policy !== null &&
    policy.policy_ref === plan.policy_ref &&
    policy.version === plan.policy_version
  );
}

/**
 * Holds win at execution too: any purge item not yet purged that a current
 * hold (or an unknown hold register) covers is moved to `held`. Holds only
 * ever add restriction here; a released hold needs a new dry run.
 */
export async function applyCurrentHolds(
  tx: Tx,
  plan: DeletionPlanWithItems,
  holds: LegalHoldReading,
): Promise<PlanItem[]> {
  const attemptable: PlanItem[] = [];
  for (const item of plan.items) {
    if (item.planned_action !== 'purge' || !RESUMABLE.has(item.outcome))
      continue;
    const holdRef = holdFor(
      holds,
      item.data_class,
      item.store as DeletionStore,
    );
    if (holdRef) {
      await tx.tenant_deletion_plan_items.updateMany({
        where: {
          id: item.id,
          plan_id: plan.id,
          tenant_id: plan.tenant_id,
          outcome: item.outcome,
        },
        data: { outcome: 'held', hold_ref: holdRef },
      });
      continue;
    }
    attemptable.push(item);
  }
  return attemptable;
}

/** Run each attemptable store effect; an exception is an explicit failure. */
export async function runStoreEffects(
  executor: DeletionStoreExecutorPort,
  plan: DeletionPlanWithItems,
  items: PlanItem[],
): Promise<Array<{ item: PlanItem; result: DeletionStoreResult }>> {
  const results: Array<{ item: PlanItem; result: DeletionStoreResult }> = [];
  for (const item of items) {
    const result = await executor
      .apply({
        tenantId: plan.tenant_id,
        planId: plan.id,
        itemId: item.id,
        store: item.store as DeletionStore,
        dataClass: item.data_class,
      })
      .catch((): DeletionStoreResult => 'failed');
    results.push({ item, result });
  }
  return results;
}

/** Record each per-store outcome; a purged item is never moved back. */
export async function recordStoreResults(
  tx: Tx,
  plan: DeletionPlanWithItems,
  results: Array<{ item: PlanItem; result: DeletionStoreResult }>,
  now: Date,
): Promise<void> {
  for (const { item, result } of results) {
    await tx.tenant_deletion_plan_items.updateMany({
      where: {
        id: item.id,
        plan_id: plan.id,
        tenant_id: plan.tenant_id,
        outcome: { in: [...RESUMABLE] },
      },
      data: {
        outcome: result,
        attempts: { increment: 1 },
        last_attempt_at: now,
      },
    });
  }
}

/**
 * Close the pass: `completed` only when every purge item is purged (then the
 * tombstone goes to the platform ledger with the disclosed omissions);
 * otherwise `partial`, kept until reconciled.
 */
export async function finishPass(
  tx: Tx,
  plan: DeletionPlanWithItems,
  now: Date,
): Promise<DeletionPlanState> {
  const purgeItems = plan.items.filter(
    (item) => item.planned_action === 'purge',
  );
  const done =
    purgeItems.length > 0 &&
    purgeItems.every((item) => item.outcome === 'purged');
  const retainedOpen = plan.items.some((item) => item.outcome === 'held');
  const state: DeletionPlanState =
    done && !retainedOpen ? 'completed' : 'partial';
  await tx.tenant_deletion_plans.updateMany({
    where: { id: plan.id, tenant_id: plan.tenant_id, version: plan.version },
    data: { state, version: { increment: 1 }, updated_at: now },
  });
  if (state === 'completed') {
    const omissions = plan.items
      .filter((item) => item.irreversible_omission !== null)
      .map((item) => ({
        store: item.store,
        data_class: item.data_class,
        omission: item.irreversible_omission,
      }));
    await tx.tenant_deletion_tombstones.create({
      data: {
        plan_id: plan.id,
        tenant_id: plan.tenant_id,
        jurisdiction: plan.jurisdiction,
        policy_ref: plan.policy_ref,
        policy_version: plan.policy_version,
        disclosed_omissions: omissions as Prisma.InputJsonValue,
      },
    });
  }
  return state;
}
