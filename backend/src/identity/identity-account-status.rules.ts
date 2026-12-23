/**
 * US-21.5 / FR-016: the six-state account status vocabulary.
 *
 * The allowed-edge table and appeal path are OPEN (spec "Blueprint
 * Reconciliation": DECISION::BP-ACCOUNT-STATUS-001; OWNER-IDENTITY-001 turns
 * the ceremony off for release 1). Until that table is decided, NO edge is
 * allowed: `isAllowedStatusEdge` answers false for every pair, so the
 * transition operation can never succeed by default. Adding an edge is a
 * reviewed change to ALLOWED_STATUS_EDGES, never a runtime switch.
 */

export const ACCOUNT_STATUSES = [
  'pending',
  'active',
  'restricted',
  'compromised',
  'suspended',
  'closed',
] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

/** Decided edges. Empty until DECISION::BP-ACCOUNT-STATUS-001 is made. */
export const ALLOWED_STATUS_EDGES: ReadonlyArray<
  readonly [AccountStatus, AccountStatus]
> = Object.freeze([]);

/**
 * The closed reason codes of an applied change. The list is the owner's to
 * decide (DECISION::BP-ACCOUNT-STATUS-001); until then it is empty, so no free
 * text such as a name can reach the audit row. A reviewed constant, never a
 * runtime switch.
 */
export const ACCOUNT_STATUS_REASON_CODES: readonly string[] = Object.freeze([]);

export function isAllowedStatusEdge(
  from: AccountStatus,
  to: AccountStatus,
  edges: ReadonlyArray<
    readonly [AccountStatus, AccountStatus]
  > = ALLOWED_STATUS_EDGES,
): boolean {
  if (from === to) return false;
  return edges.some(([a, b]) => a === from && b === to);
}

/**
 * The spec's fixed constraint, independent of the open table: restricted and
 * compromised accounts can never reactivate themselves (spec "Data Ownership
 * & Isolation" row for account status).
 */
export function isSelfReactivationForbidden(
  actorIsSubject: boolean,
  from: AccountStatus,
  to: AccountStatus,
): boolean {
  return (
    actorIsSubject &&
    (from === 'restricted' || from === 'compromised') &&
    to === 'active'
  );
}

/**
 * Read a legacy `profiles.status` string. Only exact vocabulary members are
 * recognised; anything else is `null` (unknown), never guessed into a state.
 */
export function parseAccountStatus(
  raw: string | null | undefined,
): AccountStatus | null {
  if (typeof raw !== 'string') return null;
  return (ACCOUNT_STATUSES as readonly string[]).includes(raw)
    ? (raw as AccountStatus)
    : null;
}
