import { Prisma, entitlement_suspensions } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';
import { bumpTenantAuthority } from './authority-generation-bump.helper';

export type EntitlementSuspensionRow = entitlement_suspensions;

/**
 * The subscription named in the path must be this tenant's own row; a foreign
 * or unknown id is a 404 that reveals nothing about another tenant.
 */
export async function readTenantSubscription(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subscriptionId: string,
): Promise<{ id: string; status: string }> {
  const row = await tx.tenant_subscription.findFirst({
    where: { id: subscriptionId, tenant_id: tenantId },
    select: { id: true, status: true },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Subscription not found',
    );
  }
  return row;
}

/** Most approved map rows one suspension may resolve; more refuses it. */
export const ENTITLEMENT_MAP_READ_MAX = 1000;

/**
 * Resolve entitlement keys to operation ids through ONE approved map version.
 * Deny by default: an unknown version, an unapproved row or a key that maps to
 * no operation refuses the suspension rather than stopping a guessed set.
 * Coverage is a database aggregate, and a mapping larger than the read limit
 * refuses too, so a capped prefix can never hide a key or drop an operation.
 */
export async function resolveMappedOperations(
  tx: Prisma.TransactionClient,
  mapVersion: number,
  entitlementKeys: string[],
): Promise<string[]> {
  const where = {
    map_version: mapVersion,
    state: 'approved',
    entitlement_key: { in: entitlementKeys },
  };
  const coverage = await tx.entitlement_operation_maps.groupBy({
    by: ['entitlement_key'],
    where,
    orderBy: { entitlement_key: 'asc' },
  });
  const covered = new Set(coverage.map((r) => r.entitlement_key));
  const missing = entitlementKeys.filter((k) => !covered.has(k));
  if (missing.length > 0) {
    throw new DomainException(
      ErrorCode.ENTITLEMENT_OPERATION_MAP_UNAVAILABLE,
      'No approved operation map covers these entitlements',
      { map_version: mapVersion, missing_keys: missing },
    );
  }
  const rows = await tx.entitlement_operation_maps.findMany({
    where,
    select: { entitlement_key: true, operation_id: true },
    orderBy: [{ entitlement_key: 'asc' }, { operation_id: 'asc' }],
    take: ENTITLEMENT_MAP_READ_MAX + 1,
  });
  if (rows.length >= ENTITLEMENT_MAP_READ_MAX + 1) {
    throw new DomainException(
      ErrorCode.ENTITLEMENT_OPERATION_MAP_UNAVAILABLE,
      'The approved operation map is too large to resolve completely',
      { map_version: mapVersion },
    );
  }
  return [...new Set(rows.map((r) => r.operation_id))].sort();
}

export async function readSuspension(
  tx: Prisma.TransactionClient,
  tenantId: string,
  subscriptionId: string,
  suspensionId: string,
): Promise<EntitlementSuspensionRow> {
  const row = await tx.entitlement_suspensions.findFirst({
    where: {
      id: suspensionId,
      tenant_id: tenantId,
      subscription_id: subscriptionId,
    },
  });
  if (!row) {
    throw new DomainException(
      ErrorCode.RESOURCE_NOT_FOUND,
      'Suspension not found',
    );
  }
  return row;
}

/** Whether a suspension window covers `at` (scheduled ones change nothing yet). */
export function suspensionCovers(
  row: Pick<
    EntitlementSuspensionRow,
    'state' | 'effective_at' | 'lift_effective_at'
  >,
  at: Date,
): boolean {
  if (row.state === 'cancelled') return false;
  if (row.effective_at.getTime() > at.getTime()) return false;
  return (
    !row.lift_effective_at || at.getTime() < row.lift_effective_at.getTime()
  );
}

/** Append-only transition fact plus the audit row, in the caller's transaction. */
export async function recordSuspensionTransition(
  tx: Prisma.TransactionClient,
  t: {
    tenantId: string;
    subscriptionId: string;
    suspensionId: string;
    actorUserId: string;
    transition: 'suspend' | 'lift';
    effectiveAt: Date;
    reason: string;
    intentId: string;
    digest: string;
  },
): Promise<void> {
  await tx.entitlement_suspension_events.create({
    data: {
      tenant_id: t.tenantId,
      subscription_id: t.subscriptionId,
      suspension_id: t.suspensionId,
      transition: t.transition,
      effective_at: t.effectiveAt,
      reason: t.reason,
      actor_id: t.actorUserId,
      intent_id: t.intentId,
      request_digest: t.digest,
    },
  });
  await writeLifecycleAudit(tx, {
    tenantId: t.tenantId,
    actorUserId: t.actorUserId,
    action:
      t.transition === 'suspend'
        ? 'ENTITLEMENT_SUSPEND'
        : 'ENTITLEMENT_SUSPEND_LIFT',
    resourceType: 'entitlement_suspension',
    resourceId: t.suspensionId,
    changes: { effective_at: t.effectiveAt.toISOString() },
  });
  if (t.transition === 'suspend') {
    // FR-003: a subscription-dependent suspension narrows the tenant; bump in the same tx.
    await bumpTenantAuthority(tx, {
      tenantId: t.tenantId,
      reason: 'SUBSCRIPTION',
      actorUserId: t.actorUserId,
    });
  }
}
export async function suspensionReplay(
  tx: Prisma.TransactionClient,
  tenantId: string,
  actorUserId: string,
  intentId: string,
  digest: string,
) {
  const replay = replayOrRefuse(
    await tx.entitlement_suspension_events.findUnique({
      where: {
        tenant_id_intent_id: {
          tenant_id: tenantId,
          intent_id: intentId,
        },
      },
    }),
    digest,
  );
  if (replay && replay.actor_id !== actorUserId) {
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'Not your intent',
    );
  }
  return replay;
}
