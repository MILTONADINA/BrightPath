import {
  ARCHIVE_ALLOWED_FROM,
  TENANT_LIFECYCLE_STATES,
  type TenantLifecycleState,
} from '../common/graph-domain-persistence-policy-helper';

/**
 * Feature 14 FR-011 / US-14.4 (BP-BLUEPRINT-0092-R03-AC-001): every lifecycle
 * edge this module performs is written out explicitly, allowed or forbidden,
 * with the instant at which it takes effect. Nothing is inferred from a
 * missing entry: an absent (operation, from) pair is FORBIDDEN.
 *
 * Decided by the spec:
 *  - ACTIVE -> ARCHIVED is forbidden (Edge Cases, API table).
 *  - ARCHIVED -> ARCHIVED is forbidden (already archived).
 *  - restore applies only to ARCHIVED and returns to the archived-from state
 *    with the same identity, scope and history (FR-011).
 * Undecided (open question: which states count as "inactive"): archive from
 * PENDING, RESTRICTED, SUSPENDED, CANCELED and from no recorded state. Those
 * edges stay DENIED as UNDECIDED_EDGE until the owner names them in
 * ARCHIVE_ALLOWED_FROM; this module never widens the set on its own.
 *
 * Edges owned by other features (ACTIVE <-> RESTRICTED is LB-06-F10, Feature
 * 36) are not performed here and are therefore not in this matrix.
 *
 * No edge carries an erasure: archive and restore append one transition row
 * and never delete or rewrite a transition, provisioning intent, recovery
 * record or audit row. ERASURE_FLAGS lists request fields that would try.
 */
export type LifecycleOperation = 'archive' | 'restore';

export type LifecycleEdgeStatus = 'ALLOWED' | 'FORBIDDEN' | 'UNDECIDED';

/** When the edge takes effect. */
export type LifecycleEffectiveTime =
  /** The operator-supplied effective_at, which may not lie in the past. */
  | 'REQUESTED_EFFECTIVE_AT'
  /** The commit instant of the transition. */
  | 'COMMIT_TIME';

export type LifecycleEdgeReason =
  | 'FORBIDDEN_EDGE'
  | 'UNDECIDED_EDGE'
  | 'NOT_ARCHIVED'
  | 'BACKDATED_EFFECTIVE_TIME'
  | 'ERASURE_FLAG';

export interface LifecycleEdge {
  operation: LifecycleOperation;
  from: TenantLifecycleState | null;
  /** 'ARCHIVED_FROM' = the state recorded as from_state on the archive transition. */
  to: TenantLifecycleState | 'ARCHIVED_FROM';
  status: LifecycleEdgeStatus;
  effectiveTime: LifecycleEffectiveTime;
  reason: LifecycleEdgeReason | null;
}

function archiveEdge(from: TenantLifecycleState | null): LifecycleEdge {
  const forbidden = from === 'ACTIVE' || from === 'ARCHIVED';
  const allowed =
    from !== null && !forbidden && ARCHIVE_ALLOWED_FROM.includes(from);
  return {
    operation: 'archive',
    from,
    to: 'ARCHIVED',
    status: forbidden ? 'FORBIDDEN' : allowed ? 'ALLOWED' : 'UNDECIDED',
    effectiveTime: 'REQUESTED_EFFECTIVE_AT',
    reason: forbidden ? 'FORBIDDEN_EDGE' : allowed ? null : 'UNDECIDED_EDGE',
  };
}

function restoreEdge(from: TenantLifecycleState | null): LifecycleEdge {
  const allowed = from === 'ARCHIVED';
  return {
    operation: 'restore',
    from,
    to: 'ARCHIVED_FROM',
    status: allowed ? 'ALLOWED' : 'FORBIDDEN',
    effectiveTime: 'COMMIT_TIME',
    reason: allowed ? null : 'NOT_ARCHIVED',
  };
}

const FROM_STATES: readonly (TenantLifecycleState | null)[] = [
  null,
  ...TENANT_LIFECYCLE_STATES,
];

/** The full explicit matrix: one row per (operation, from state), no gaps. */
export const TENANT_LIFECYCLE_EDGE_MATRIX: readonly LifecycleEdge[] =
  Object.freeze([
    ...FROM_STATES.map(archiveEdge),
    ...FROM_STATES.map(restoreEdge),
  ]);

/** Request fields that would let one flag erase pending recovery or audit; always refused. */
export const ERASURE_FLAGS: readonly string[] = [
  'purge',
  'erase',
  'hard_delete',
  'delete_data',
  'drop_recovery',
  'skip_audit',
  'clear_pending',
  'force',
];

export function findErasureFlags(body: object): string[] {
  return Object.keys(body).filter((key) =>
    ERASURE_FLAGS.includes(key.toLowerCase()),
  );
}

export function lookupLifecycleEdge(
  operation: LifecycleOperation,
  from: TenantLifecycleState | null,
): LifecycleEdge {
  const edge = TENANT_LIFECYCLE_EDGE_MATRIX.find(
    (candidate) => candidate.operation === operation && candidate.from === from,
  );
  // An unknown stored state is not in the matrix: forbidden, never inferred.
  return (
    edge ?? {
      operation,
      from,
      to: operation === 'archive' ? 'ARCHIVED' : 'ARCHIVED_FROM',
      status: 'FORBIDDEN',
      effectiveTime:
        operation === 'archive' ? 'REQUESTED_EFFECTIVE_AT' : 'COMMIT_TIME',
      reason: 'FORBIDDEN_EDGE',
    }
  );
}

export type LifecycleEdgeDecision =
  | { allowed: true; to: TenantLifecycleState; effectiveAt: Date }
  | { allowed: false; reason: LifecycleEdgeReason };

function asState(
  value: string | null | undefined,
): TenantLifecycleState | null {
  if (value === null || value === undefined) return null;
  return (TENANT_LIFECYCLE_STATES as readonly string[]).includes(value)
    ? (value as TenantLifecycleState)
    : ('__UNKNOWN__' as TenantLifecycleState);
}

/**
 * Decide one edge from the latest stored transition. `archivedFrom` is the
 * from_state of that latest (archive) transition; restore returns there.
 */
export function decideLifecycleEdge(args: {
  operation: LifecycleOperation;
  currentState: string | null | undefined;
  archivedFrom: string | null | undefined;
  requestedEffectiveAt?: Date;
  body: object;
  now: Date;
}): LifecycleEdgeDecision {
  if (findErasureFlags(args.body).length > 0)
    return { allowed: false, reason: 'ERASURE_FLAG' };
  const edge = lookupLifecycleEdge(args.operation, asState(args.currentState));
  if (edge.status !== 'ALLOWED') {
    return { allowed: false, reason: edge.reason ?? 'FORBIDDEN_EDGE' };
  }
  if (edge.operation === 'restore') {
    const target = asState(args.archivedFrom);
    // Restore needs a real archived-from state; ARCHIVED or unknown is not one.
    if (
      target === null ||
      target === 'ARCHIVED' ||
      !TENANT_LIFECYCLE_STATES.includes(target)
    ) {
      return { allowed: false, reason: 'NOT_ARCHIVED' };
    }
    return { allowed: true, to: target, effectiveAt: args.now };
  }
  const at = args.requestedEffectiveAt;
  if (!at || Number.isNaN(at.getTime()) || at.getTime() < args.now.getTime()) {
    return { allowed: false, reason: 'BACKDATED_EFFECTIVE_TIME' };
  }
  return { allowed: true, to: 'ARCHIVED', effectiveAt: at };
}
