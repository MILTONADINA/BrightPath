import { Prisma } from '@prisma/client';
import type { AuditService } from '../../audit/audit.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type {
  IntentFact,
  PolicySnapshot,
} from '../../common/graph-workflow-account-release-recovery-policy-helper';
import { countTransition } from '../release/release-operation-metrics.helper';

/**
 * Feature 93 shared persistence helpers for the SaaS lifecycle services.
 *
 * Every read and write carries the tenant predicate. Operator (control-plane)
 * routes derive tenant_id from the loaded subscription row, never from the
 * request body. Lifecycle decisions use database time (Edge Cases: clock skew).
 */

export type Tx = Prisma.TransactionClient;

export interface LifecycleActor {
  userId: string | null;
  kind: 'operator' | 'school_admin' | 'job';
}

export interface SubscriptionRow {
  id: string;
  tenant_id: string;
  status: string;
  version: number;
  current_period_start: Date | null;
  current_period_end: Date | null;
  cancel_at_period_end: boolean | null;
  plan_id: string | null;
}

const SUBSCRIPTION_SELECT = {
  id: true,
  tenant_id: true,
  status: true,
  version: true,
  current_period_start: true,
  current_period_end: true,
  cancel_at_period_end: true,
  plan_id: true,
} as const;

export const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
} as const;

export async function dbNow(tx: Tx | PrismaService): Promise<Date> {
  const rows = await tx.$queryRaw<{ now: Date }[]>`SELECT now() AS now`;
  return rows[0].now;
}

/** Control-plane load by id; the tenant scope comes from the row itself. */
export async function loadSubscriptionById(
  tx: Tx,
  subscriptionId: string,
): Promise<SubscriptionRow> {
  const row = await tx.tenant_subscription.findUnique({
    where: { id: subscriptionId },
    select: SUBSCRIPTION_SELECT,
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Subscription not found',
    );
  }
  return row;
}

/** Tenant-scoped load for a school administrator's own subscription. */
export async function loadSubscriptionForTenant(
  tx: Tx,
  tenantId: string,
): Promise<SubscriptionRow> {
  const row = await tx.tenant_subscription.findFirst({
    where: { tenant_id: tenantId },
    select: SUBSCRIPTION_SELECT,
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Subscription not found',
    );
  }
  return row;
}

/** Version compare-and-set; the loser gets the typed stale-version conflict. */
export async function advanceSubscription(
  tx: Tx,
  sub: SubscriptionRow,
  baseVersion: number,
  data: Prisma.tenant_subscriptionUpdateManyMutationInput,
  now: Date,
): Promise<number> {
  const { count } = await tx.tenant_subscription.updateMany({
    where: { id: sub.id, tenant_id: sub.tenant_id, version: baseVersion },
    data: { ...data, version: { increment: 1 }, updated_at: now },
  });
  if (count !== 1) {
    throw new DomainException(
      ErrorCode.SUBSCRIPTION_STALE_VERSION,
      'The subscription changed; reload and retry.',
      { current_version: sub.version },
    );
  }
  return baseVersion + 1;
}

export interface TransitionFact {
  transition: string;
  fromStatus: string;
  toStatus: string;
  fromVersion: number;
  toVersion: number;
  policyId?: string | null;
  evidenceRef?: string | null;
  intentId?: string | null;
}

/** Append-only transition row and its audit event, in the caller's transaction. */
export async function recordTransition(
  tx: Tx,
  audit: AuditService,
  sub: SubscriptionRow,
  actor: LifecycleActor,
  fact: TransitionFact,
): Promise<void> {
  await tx.subscription_transitions.create({
    data: {
      tenant_id: sub.tenant_id,
      subscription_id: sub.id,
      transition: fact.transition,
      from_status: fact.fromStatus,
      to_status: fact.toStatus,
      from_version: fact.fromVersion,
      to_version: fact.toVersion,
      policy_id: fact.policyId ?? null,
      evidence_ref: fact.evidenceRef ?? null,
      intent_id: fact.intentId ?? null,
      actor_user_id: actor.userId,
      actor_kind: actor.kind,
    },
  });
  await audit.logAwait(
    {
      tenantId: sub.tenant_id,
      userId: actor.userId,
      action: 'UPDATE',
      resourceType: `subscription.${fact.transition}`,
      resourceId: sub.id,
    },
    { tx },
  );
  countTransition(fact.transition, 'committed');
}

/** Ids-only audit of a refusal (no payload, no amounts). */
export async function auditRefusal(
  audit: AuditService,
  sub: SubscriptionRow,
  actor: LifecycleActor,
  event: string,
): Promise<void> {
  await audit.logAwait(
    {
      tenantId: sub.tenant_id,
      userId: actor.userId,
      action: 'UPDATE',
      resourceType: `subscription.${event}`,
      resourceId: sub.id,
    },
    { failClosed: true },
  );
  countTransition(event, 'refused');
}

/** Tenant policy version wins over the platform default; none means absent. */
export async function loadEffectivePolicy(
  tx: Tx,
  tenantId: string,
  now: Date,
): Promise<PolicySnapshot | null> {
  const rows = await tx.subscription_policies.findMany({
    where: {
      OR: [{ tenant_id: tenantId }, { tenant_id: null }],
      effective_at: { lte: now },
    },
    // INV-AUTHZ-565: tenant rows first, so newer platform defaults can never
    // push the tenant's own version out of the window.
    orderBy: [
      { tenant_id: { sort: 'asc', nulls: 'last' } },
      { effective_at: 'desc' },
      { policy_version: 'desc' },
    ],
    take: 1,
  });
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    policy_version: row.policy_version,
    grace_period_hours: row.grace_period_hours,
    skew_tolerance_seconds: row.skew_tolerance_seconds,
    outage_rule: row.outage_rule as PolicySnapshot['outage_rule'],
    allows_immediate_cancel: row.allows_immediate_cancel,
    minimum_rights: Array.isArray(row.minimum_rights)
      ? (row.minimum_rights as string[])
      : [],
  };
}

/** Bounded read of the subscription's collection intents as decision facts. */
export async function loadIntentFacts(
  tx: Tx,
  sub: SubscriptionRow,
): Promise<IntentFact[]> {
  const rows = await tx.collection_intents.findMany({
    where: { tenant_id: sub.tenant_id, subscription_id: sub.id },
    select: {
      status: true,
      amount: true,
      currency: true,
      disputed: true,
      method: true,
    },
    orderBy: { created_at: 'desc' },
    take: 500,
  });
  return rows.map((r) => ({
    status: r.status as IntentFact['status'],
    amount: r.amount,
    currency: r.currency,
    disputed: r.disputed,
    method: r.method as IntentFact['method'],
  }));
}

/** Intent replay: the committed transition recorded for this intent, if any. */
export function findTransitionByIntent(
  tx: Tx,
  sub: SubscriptionRow,
  intentId: string,
  transition: string,
) {
  return tx.subscription_transitions.findFirst({
    where: {
      tenant_id: sub.tenant_id,
      subscription_id: sub.id,
      intent_id: intentId,
      transition,
    },
    select: { to_status: true, to_version: true },
  });
}
