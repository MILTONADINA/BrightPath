import type { Prisma } from '@prisma/client';
import {
  replayOrRefuse,
  writeLifecycleAudit,
} from '../../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import type {
  DeletionRetentionPolicy,
  LegalHoldReading,
} from './deletion-plan.ports';
import {
  deletionPolicyRequired,
  projectPlan,
  readOwnPlan,
  type DeletionPlanWithItems,
  type PlannedItem,
} from './deletion-plan.helper';
import {
  applyCurrentHolds,
  finishPass,
  policyStillMatches,
  recordStoreResults,
  type runStoreEffects,
} from './deletion-plan-execution.helper';
import type {
  TenancyLifecycleCreateDeletionPlanDto,
  TenancyLifecycleExecuteDeletionPlanDto,
} from './dto/deletion-plan.dto';

type Tx = Prisma.TransactionClient;
type StoreResults = Awaited<ReturnType<typeof runStoreEffects>>;

/** The locked body of DeletionPlanService.createDryRun. */
export async function createDryRunInTx(
  tx: Tx,
  tenantId: string,
  actorUserId: string,
  dto: TenancyLifecycleCreateDeletionPlanDto,
  digest: string,
  jurisdiction: string,
  policy: DeletionRetentionPolicy | null,
  holds: LegalHoldReading,
  items: PlannedItem[],
) {
  const replay = replayOrRefuse(
    await tx.tenant_deletion_plans.findUnique({
      where: {
        tenant_id_intent_id: { tenant_id: tenantId, intent_id: dto.intent_id },
      },
    }),
    digest,
  );
  if (replay) return projectPlan(await readOwnPlan(tx, tenantId, replay.id));
  const plan = await tx.tenant_deletion_plans.create({
    data: {
      tenant_id: tenantId,
      intent_id: dto.intent_id,
      request_digest: digest,
      jurisdiction,
      state: 'dry_run',
      purge_permitted: policy !== null,
      policy_ref: policy?.policy_ref ?? null,
      policy_version: policy?.version ?? null,
      holds_status: holds.status,
      reason: dto.reason,
      requested_by: actorUserId,
      version: 1,
    },
  });
  await tx.tenant_deletion_plan_items.createMany({
    data: items.map((item) => ({
      ...item,
      plan_id: plan.id,
      tenant_id: tenantId,
      attempts: 0,
    })),
  });
  await writeLifecycleAudit(tx, {
    tenantId,
    actorUserId,
    action: 'TENANT_DELETION_PLAN_DRY_RUN',
    resourceType: 'tenant_deletion_plan',
    resourceId: plan.id,
    changes: {
      intent_id: dto.intent_id,
      purge_permitted: policy !== null,
      holds_status: holds.status,
    },
  });
  return projectPlan(await readOwnPlan(tx, tenantId, plan.id));
}

/** The first locked step of DeletionPlanService.execute: re-check policy, apply holds, mark executing. */
export async function startExecutePassInTx(
  tx: Tx,
  tenantId: string,
  planId: string,
  policy: DeletionRetentionPolicy | null,
  holds: LegalHoldReading,
  now: Date,
) {
  const plan = await readOwnPlan(tx, tenantId, planId);
  if (!policyStillMatches(plan, policy)) {
    throw deletionPolicyRequired(
      'No matching counsel retention policy: the plan cannot purge',
    );
  }
  const items = await applyCurrentHolds(tx, plan, holds);
  await tx.tenant_deletion_plans.updateMany({
    where: { id: planId, tenant_id: tenantId, state: { not: 'completed' } },
    data: { state: 'executing', updated_at: now },
  });
  return { plan, items };
}

/** The final locked step of DeletionPlanService.execute: record results, finish the pass, audit. */
export async function finishExecutePassInTx(
  tx: Tx,
  tenantId: string,
  planId: string,
  actorUserId: string,
  dto: TenancyLifecycleExecuteDeletionPlanDto,
  digest: string,
  attemptable: { plan: DeletionPlanWithItems },
  results: StoreResults,
  now: Date,
) {
  await recordStoreResults(tx, attemptable.plan, results, now);
  const state = await finishPass(
    tx,
    await readOwnPlan(tx, tenantId, planId),
    now,
  );
  await tx.tenant_deletion_plan_runs.create({
    data: {
      tenant_id: tenantId,
      plan_id: planId,
      intent_id: dto.intent_id,
      request_digest: digest,
      result_state: state,
      actor_user_id: actorUserId,
    },
  });
  await writeLifecycleAudit(tx, {
    tenantId,
    actorUserId,
    action: 'TENANT_DELETION_PLAN_EXECUTE_PASS',
    resourceType: 'tenant_deletion_plan',
    resourceId: planId,
    changes: {
      intent_id: dto.intent_id,
      result_state: state,
      attempted: results.length,
    },
  });
  return projectPlan(await readOwnPlan(tx, tenantId, planId));
}
