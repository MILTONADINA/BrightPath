/**
 * BPA-LIBRARY D2 — contract and operations catalogue.
 *
 * Pure decisions only: no I/O, no clock, no tenant, secret or provider value.
 * Re-exported unchanged by ./graph-library-policy-helper, which documents the
 * boundary as a whole.
 */

export const LIBRARY_POLICY_CONTRACT_VERSION = 'library-policy-v1';

/**
 * Working labels (cross-spec convention 20): the dotted vocabulary is assigned
 * its final names with the catalogue operation ids by LB-09, and no name here
 * creates authority on its own.
 */
export const LIBRARY_CAPABILITIES = [
  'library.catalogue.write',
  'library.copy.write',
  'library.licence.write',
  'library.reserve',
  'library.loan.commit',
  'library.return.record',
  'library.loss.record',
  'library.loss.review',
  'library.fine.assess',
  'library.fine.decide-appeal',
] as const;
export type LibraryCapability = (typeof LIBRARY_CAPABILITIES)[number];

export const LIBRARY_TARGET_KINDS = ['COPY', 'LICENCE'] as const;
export type LibraryTargetKind = (typeof LIBRARY_TARGET_KINDS)[number];

export const LIBRARY_CUSTODY_STATES = [
  'AVAILABLE',
  'RESERVED',
  'ON_LOAN',
  'LOST',
  'RETIRED',
] as const;
export type LibraryCustodyState = (typeof LIBRARY_CUSTODY_STATES)[number];

export const LIBRARY_CUSTODY_EVENTS = [
  'REGISTER',
  'RESERVE',
  'RELEASE',
  'LOAN',
  'RETURN',
  'LOSS',
  'CORRECTION',
  'RETIRE',
] as const;
export type LibraryCustodyEvent = (typeof LIBRARY_CUSTODY_EVENTS)[number];

export type LibraryThrottleClass = 'DESK' | 'FINE';

export interface LibraryOperationContract {
  readonly id: string;
  readonly method: 'POST' | 'PATCH' | 'DELETE';
  readonly path: string;
  readonly capability: LibraryCapability | 'BORROWER_STANDING';
  readonly idempotency: 'ZERO_OR_ONE';
  readonly throttle: LibraryThrottleClass;
}

const op = (
  id: string,
  method: LibraryOperationContract['method'],
  path: string,
  capability: LibraryOperationContract['capability'],
  throttle: LibraryThrottleClass = 'DESK',
): LibraryOperationContract => ({
  id,
  method,
  path,
  capability,
  idempotency: 'ZERO_OR_ONE',
  throttle,
});

/** The target operation contract; routes are relative to the global prefix. */
export const LIBRARY_OPERATIONS: readonly LibraryOperationContract[] = [
  op(
    'library.title.create',
    'POST',
    '/library/titles',
    'library.catalogue.write',
  ),
  op(
    'library.title.revise',
    'PATCH',
    '/library/titles/:id',
    'library.catalogue.write',
  ),
  op('library.copy.register', 'POST', '/library/copies', 'library.copy.write'),
  op(
    'library.copy.retire',
    'POST',
    '/library/copies/:id/retire',
    'library.copy.write',
  ),
  op(
    'library.licence.register',
    'POST',
    '/library/licences',
    'library.licence.write',
  ),
  op(
    'library.licence.change',
    'PATCH',
    '/library/licences/:id',
    'library.licence.write',
  ),
  op(
    'library.reservation.create',
    'POST',
    '/library/reservations',
    'library.reserve',
  ),
  op(
    'library.reservation.cancel',
    'DELETE',
    '/library/reservations/:id',
    'library.reserve',
  ),
  op('library.loan.commit', 'POST', '/library/loans', 'library.loan.commit'),
  op(
    'library.return.record',
    'POST',
    '/library/loans/:id/return',
    'library.return.record',
  ),
  op('library.loss.record', 'POST', '/library/losses', 'library.loss.record'),
  op(
    'library.loss.review',
    'POST',
    '/library/losses/:id/review',
    'library.loss.review',
  ),
  op(
    'library.fine.assess',
    'POST',
    '/library/fines',
    'library.fine.assess',
    'FINE',
  ),
  op(
    'library.appeal.file',
    'POST',
    '/library/fines/:id/appeal',
    'BORROWER_STANDING',
    'FINE',
  ),
  op(
    'library.appeal.decide',
    'POST',
    '/library/fines/:id/appeal/decision',
    'library.fine.decide-appeal',
    'FINE',
  ),
];

export interface LibraryReleaseProfileView {
  readonly admitted_operations?: readonly string[];
}

/** An operation is reachable only when the profile names it (nonactivating). */
export function isLibraryOperationAdmitted(
  profile: LibraryReleaseProfileView | null | undefined,
  operationId: string,
): boolean {
  return (
    LIBRARY_OPERATIONS.some((operation) => operation.id === operationId) &&
    profile?.admitted_operations?.includes(operationId) === true
  );
}

// ---------------------------------------------------------------------------
// Automatic consequences: the closed table of what time or a conflict may do.
// ---------------------------------------------------------------------------

export type LibraryAutomaticTrigger =
  | 'DUE_DATE_PASSED'
  | 'MISSING_RETURN'
  | 'OUTSTANDING_FINE'
  | 'CUSTODY_CONFLICT'
  | 'RESERVATION_EXPIRED'
  | 'LICENCE_EXPIRED';

/**
 * No trigger may create a fine, a loss, a culpability finding or a block on
 * educational records; the only automatic effects are capacity release and
 * denial of NEW digital access (FR-010, FR-013, FR-018, SC-004).
 */
export const AUTOMATIC_CONSEQUENCES: Readonly<
  Record<LibraryAutomaticTrigger, readonly string[]>
> = Object.freeze({
  DUE_DATE_PASSED: [],
  MISSING_RETURN: [],
  OUTSTANDING_FINE: [],
  CUSTODY_CONFLICT: [],
  RESERVATION_EXPIRED: ['RELEASE_CAPACITY'],
  LICENCE_EXPIRED: ['DENY_NEW_ACCESS'],
});

export function automaticConsequencesOf(
  trigger: LibraryAutomaticTrigger,
): readonly string[] {
  return AUTOMATIC_CONSEQUENCES[trigger];
}
