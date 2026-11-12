import {
  evaluateReactivationEligibility,
  type ReactivationBlocker,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import type { SaasReactivationDependencyAdapter } from './saas-reactivation-dependency.adapter';
import {
  dbNow,
  loadSubscriptionById,
  type SubscriptionRow,
  type Tx,
} from './saas-lifecycle-store.helper';

/**
 * Feature 93 reactivation eligibility (US-93.7, FR-013) - the ONE evaluation
 * path shared by POST /platform/subscriptions/:id/reactivation and the
 * read-only GET .../reactivation-eligibility. It reads database time, the
 * dependency port (prior profile, legal/provider evidence, quota, artifact
 * compatibility) and the outstanding indeterminate effects, then delegates the
 * decision to the pure policy helper. It writes nothing.
 */

export const REACTIVATABLE_STATUSES: readonly string[] = [
  'cancelled',
  'expired',
  'suspended',
];

export function isReactivatable(status: string): boolean {
  return REACTIVATABLE_STATUSES.includes(status);
}

export interface ReactivationEvaluation {
  now: Date;
  blockers: ReactivationBlocker[];
}

/** FR-013 re-evaluation at request time, inside the caller's transaction. */
export async function evaluateReactivationAt(
  tx: Tx,
  dependencies: SaasReactivationDependencyAdapter,
  sub: SubscriptionRow,
  newTermsRef: string,
): Promise<ReactivationEvaluation> {
  const now = await dbNow(tx);
  const deps = await dependencies.resolve(sub.tenant_id, newTermsRef);
  const indeterminateEffects = await tx.collection_intents.count({
    where: {
      tenant_id: sub.tenant_id,
      subscription_id: sub.id,
      status: 'indeterminate',
    },
  });
  const blockers = evaluateReactivationEligibility({
    ...deps,
    indeterminateEffects,
    dbNow: now,
  });
  return { now, blockers };
}

/**
 * Read-only eligibility projection. No transition, no fact row, no audit
 * write: a GET never changes subscription state (US-93.7 "no state change").
 * A state that cannot be reactivated is reported as not eligible with
 * state_reactivatable=false; the blockers are still itemized so the operator
 * sees every remaining dependency at once.
 */
export async function readReactivationEligibility(
  tx: Tx,
  dependencies: SaasReactivationDependencyAdapter,
  subscriptionId: string,
  newTermsRef: string | null,
) {
  const sub = await loadSubscriptionById(tx, subscriptionId);
  const reactivatable = isReactivatable(sub.status);
  const { now, blockers } = await evaluateReactivationAt(
    tx,
    dependencies,
    sub,
    newTermsRef ?? '',
  );
  return {
    subscription_id: sub.id,
    status: sub.status,
    version: sub.version,
    state_reactivatable: reactivatable,
    eligible: reactivatable && blockers.length === 0,
    blockers,
    evaluated_at: now.toISOString(),
  };
}
