/**
 * BP-MANUAL-SUPPORT-HANDOFF-001 (feature 41 FR-013).
 *
 * A manual support path is an owned operational path: a verified actor of the
 * same tenant and leaf school, minimum data only (an opaque reference), a
 * durable handoff record and exactly-once reconciliation. It never bypasses a
 * tenant/leaf predicate, a money approval or a custody record: a handoff
 * cannot post money, create an approval or write custody.
 */

export const SUPPORT_HANDOFF_STATES = [
  'OPEN',
  'IN_PROGRESS',
  'RECONCILED',
  'CLOSED',
] as const;
export type SupportHandoffState = (typeof SUPPORT_HANDOFF_STATES)[number];

/** The subject kinds a handoff may concern. None of them carries an effect. */
export const SUPPORT_HANDOFF_SUBJECT_KINDS = [
  'payment_query',
  'attendance_query',
  'grade_query',
  'account_access',
  'record_correction_request',
  'other',
] as const;
export type SupportHandoffSubjectKind =
  (typeof SUPPORT_HANDOFF_SUBJECT_KINDS)[number];

/** Effects a handoff may never carry (refused, audited, nothing written). */
export const SUPPORT_HANDOFF_FORBIDDEN_EFFECTS = [
  'post_money',
  'create_approval',
  'write_custody',
] as const;

const TRANSITIONS: Readonly<
  Record<SupportHandoffState, readonly SupportHandoffState[]>
> = {
  OPEN: ['IN_PROGRESS', 'RECONCILED', 'CLOSED'],
  IN_PROGRESS: ['RECONCILED', 'CLOSED'],
  RECONCILED: ['CLOSED'],
  CLOSED: [],
};

export function canTransition(
  from: SupportHandoffState,
  to: SupportHandoffState,
): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Reconciliation happens exactly once. */
export function canReconcile(state: SupportHandoffState): boolean {
  return canTransition(state, 'RECONCILED');
}

export type HandoffRefusal =
  | 'actor_not_verified'
  | 'cross_scope'
  | 'forbidden_effect'
  | 'already_reconciled'
  | 'version_conflict';

export interface HandoffCreateFacts {
  /** Leaf school in which the actor holds the handoff capability, if any. */
  actorGrantedOrganizationId: string | null;
  requestedOrganizationId: string;
  /** Any effect field present on the request (should be none). */
  requestedEffects: readonly string[];
}

/** Decide whether a handoff may be created. */
export function decideHandoffCreate(
  facts: HandoffCreateFacts,
): { ok: true } | { ok: false; refusal: HandoffRefusal } {
  if (
    facts.requestedEffects.some((e) =>
      (SUPPORT_HANDOFF_FORBIDDEN_EFFECTS as readonly string[]).includes(e),
    )
  ) {
    return { ok: false, refusal: 'forbidden_effect' };
  }
  if (facts.actorGrantedOrganizationId === null) {
    return { ok: false, refusal: 'actor_not_verified' };
  }
  if (facts.actorGrantedOrganizationId !== facts.requestedOrganizationId) {
    return { ok: false, refusal: 'cross_scope' };
  }
  return { ok: true };
}

/** Decide a reconcile against the stored state and the caller's version (CAS). */
export function decideReconcile(
  state: SupportHandoffState,
  storedVersion: number,
  expectedVersion: number,
): { ok: true } | { ok: false; refusal: HandoffRefusal } {
  if (state === 'RECONCILED' || state === 'CLOSED') {
    return { ok: false, refusal: 'already_reconciled' };
  }
  if (storedVersion !== expectedVersion) {
    return { ok: false, refusal: 'version_conflict' };
  }
  return { ok: true };
}

/** Signal `unreconciled_handoff_age` in seconds (0 once reconciled/closed). */
export function unreconciledAgeSeconds(
  state: SupportHandoffState,
  openedAtMs: number,
  nowMs: number,
): number {
  if (state === 'RECONCILED' || state === 'CLOSED') return 0;
  return Math.max(0, Math.floor((nowMs - openedAtMs) / 1000));
}
