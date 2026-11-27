import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { TenantLifecycleState } from '../common/graph-domain-persistence-policy-helper';
import { intentReused } from './domain-persistence-identity.helper';
import type { DomainPersistenceTenantLifecycleView } from './dto/domain-persistence-lifecycle.dto';

export type TransitionStore = Pick<
  Prisma.TransactionClient,
  'tenant_lifecycle_transitions'
>;

export interface TransitionRow {
  tenant_id: string;
  version: number;
  from_state: string | null;
  to_state: string;
  effective_at: Date;
  created_at: Date;
  request_digest: string;
}

const TRANSITION_SELECT = {
  tenant_id: true,
  version: true,
  from_state: true,
  to_state: true,
  effective_at: true,
  created_at: true,
  request_digest: true,
} as const;

/** Latest versioned transition of one tenant (the explicit current state). */
export function latestTransition(
  db: TransitionStore,
  tenantId: string,
): Promise<TransitionRow | null> {
  return db.tenant_lifecycle_transitions.findFirst({
    where: { tenant_id: tenantId },
    orderBy: { version: 'desc' },
    select: TRANSITION_SELECT,
  });
}

/** Same intent and same request replays the stored transition; anything else is refused. */
export async function replayTransition(
  db: TransitionStore,
  tenantId: string,
  intentId: string,
  digest: string,
): Promise<TransitionRow | null> {
  const prior = await db.tenant_lifecycle_transitions.findFirst({
    where: { tenant_id: tenantId, intent_id: intentId },
    select: TRANSITION_SELECT,
  });
  if (prior && prior.request_digest !== digest) throw intentReused();
  return prior;
}

export function forbiddenEdge(reason: string): DomainException {
  return new DomainException(
    ErrorCode.TENANT_LIFECYCLE_EDGE_FORBIDDEN,
    'This lifecycle transition is not allowed',
    { reason },
  );
}

/** Append one transition (append-only table; the version key serialises racers). */
export function appendTransition(
  db: TransitionStore,
  row: {
    tenantId: string;
    version: number;
    from: TenantLifecycleState | null;
    to: TenantLifecycleState;
    actorId: string;
    reason: string;
    effectiveAt: Date;
    intentId: string;
    digest: string;
  },
): Promise<TransitionRow> {
  return db.tenant_lifecycle_transitions.create({
    data: {
      tenant_id: row.tenantId,
      version: row.version,
      from_state: row.from,
      to_state: row.to,
      actor_id: row.actorId,
      reason: row.reason,
      effective_at: row.effectiveAt,
      intent_id: row.intentId,
      request_digest: row.digest,
    },
    select: TRANSITION_SELECT,
  });
}

export function lifecycleView(
  row: TransitionRow,
): DomainPersistenceTenantLifecycleView {
  return {
    tenant_id: row.tenant_id,
    version: row.version,
    from_state: row.from_state,
    to_state: row.to_state,
    effective_at: row.effective_at.toISOString(),
    recorded_at: row.created_at.toISOString(),
  };
}
