/**
 * BPA-LIBRARY D2 — the nonactivating, versioned policy-input and target-contract
 * boundary for library custody, loans, losses, fines and appeals.
 *
 * Everything here is a pure decision: no I/O, no clock, no tenant, secret or
 * provider value. The library module (D3) performs the database work around
 * these decisions with explicit tenant and school predicates. Nothing in this
 * file enables an operation — every entry of LIBRARY_OPERATIONS is admitted only
 * when an approved release profile names it (BP-RELEASE-AC-001), and no school
 * policy value (fine cap, appeal window, late-appeal rule, hold length, loan
 * period) has a default here: a missing value refuses, it is never invented
 * (LB-07, convention 14).
 *
 * justified: `amountMinor` is an exact INTEGER count of minor currency units
 * (FR-009, SC-005: "minor units, one currency per amount"), never a float and
 * never arithmetic on a decimal fraction; the storage column is an integer.
 */
import { tenantWallClockToUtc } from './tenant-timezone.util';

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

// ---------------------------------------------------------------------------
// Catalogue: a title is bibliographic only.
// ---------------------------------------------------------------------------

export const TITLE_BIBLIOGRAPHIC_FIELDS = [
  'title',
  'author',
  'isbn',
  'publisher',
  'publication_year',
  'edition',
  'category',
  'subject',
  'language',
] as const;

export interface TitleRevisionEffects {
  readonly createsCopy: false;
  readonly createsLicence: false;
  readonly touchesLoans: false;
  readonly touchesReservations: false;
  readonly changesAvailability: false;
}

export type TitleRevisionPlan =
  | { ok: true; fields: string[]; effects: TitleRevisionEffects }
  | { ok: false; reason: 'EMPTY' | 'NON_BIBLIOGRAPHIC'; forbidden: string[] };

/** A revision may write bibliographic fields only (FR-011). */
export function planTitleRevision(
  patch: Readonly<Record<string, unknown>>,
): TitleRevisionPlan {
  const keys = Object.keys(patch).filter((key) => patch[key] !== undefined);
  const allowed = new Set<string>(TITLE_BIBLIOGRAPHIC_FIELDS);
  const forbidden = keys.filter((key) => !allowed.has(key));
  if (forbidden.length > 0) {
    return { ok: false, reason: 'NON_BIBLIOGRAPHIC', forbidden };
  }
  if (keys.length === 0) return { ok: false, reason: 'EMPTY', forbidden: [] };
  return {
    ok: true,
    fields: keys,
    effects: {
      createsCopy: false,
      createsLicence: false,
      touchesLoans: false,
      touchesReservations: false,
      changesAvailability: false,
    },
  };
}

// ---------------------------------------------------------------------------
// Copies.
// ---------------------------------------------------------------------------

const COPY_IDENTIFIER = /^[A-Z0-9][A-Z0-9._/-]{0,63}$/;

/** Copy identifiers are compared case-insensitively; the stored form is upper-case. */
export function normalizeCopyIdentifier(raw: string): string | null {
  const identifier = raw.trim().toUpperCase();
  return COPY_IDENTIFIER.test(identifier) ? identifier : null;
}

export type CopyRegistrationPlan =
  | { ok: true; identifier: string }
  | {
      ok: false;
      reason:
        | 'IDENTIFIER_INVALID'
        | 'TITLE_NOT_FOUND'
        | 'WRONG_SCHOOL'
        | 'DUPLICATE_IDENTIFIER';
      identifier?: string;
    };

export function planCopyRegistration(input: {
  callerOrganizationId: string;
  requestedOrganizationId?: string | null;
  titleOrganizationId: string | null;
  identifier: string;
  existingIdentifiers: ReadonlySet<string>;
}): CopyRegistrationPlan {
  const identifier = normalizeCopyIdentifier(input.identifier);
  if (identifier === null) return { ok: false, reason: 'IDENTIFIER_INVALID' };
  if (input.titleOrganizationId === null) {
    return { ok: false, reason: 'TITLE_NOT_FOUND' };
  }
  const requested = input.requestedOrganizationId ?? input.callerOrganizationId;
  if (
    requested !== input.callerOrganizationId ||
    input.titleOrganizationId !== input.callerOrganizationId
  ) {
    return { ok: false, reason: 'WRONG_SCHOOL' };
  }
  if (input.existingIdentifiers.has(identifier)) {
    return { ok: false, reason: 'DUPLICATE_IDENTIFIER', identifier };
  }
  return { ok: true, identifier };
}

export type CopyRetirementPlan =
  | { ok: true; from: LibraryCustodyState; closesLoan: false }
  | { ok: false; reason: 'ALREADY_RETIRED' | 'OPEN_LOAN' | 'RESERVED' };

/** Retirement never closes an outstanding loan or hides a live reservation. */
export function planCopyRetirement(input: {
  custodyState: LibraryCustodyState;
  hasOpenLoan: boolean;
}): CopyRetirementPlan {
  if (input.custodyState === 'RETIRED') {
    return { ok: false, reason: 'ALREADY_RETIRED' };
  }
  if (input.hasOpenLoan || input.custodyState === 'ON_LOAN') {
    return { ok: false, reason: 'OPEN_LOAN' };
  }
  if (input.custodyState === 'RESERVED') {
    return { ok: false, reason: 'RESERVED' };
  }
  return { ok: true, from: input.custodyState, closesLoan: false };
}

// ---------------------------------------------------------------------------
// Custody: compare-and-set transitions over a versioned snapshot.
// ---------------------------------------------------------------------------

export interface CustodySnapshot {
  readonly state: LibraryCustodyState;
  readonly version: number;
}

export interface CustodyClaim {
  readonly event: Exclude<LibraryCustodyEvent, 'REGISTER'>;
  /** The version the claimant saw; a stale version loses (compare-and-set). */
  readonly expectedVersion: number;
  readonly claimant?: string | null;
  readonly reservationHolder?: string | null;
}

export type CustodyDecision =
  | {
      outcome: 'APPLY';
      from: LibraryCustodyState;
      to: LibraryCustodyState;
      nextVersion: number;
    }
  | {
      outcome: 'CONFLICT';
      reason: 'VERSION_STALE';
      currentVersion: number;
      currentState: LibraryCustodyState;
    }
  | {
      outcome: 'REFUSE';
      reason: 'ILLEGAL_TRANSITION' | 'RESERVED_FOR_OTHER';
    };

const CUSTODY_TRANSITIONS: Readonly<
  Record<
    CustodyClaim['event'],
    Partial<Record<LibraryCustodyState, LibraryCustodyState>>
  >
> = {
  RESERVE: { AVAILABLE: 'RESERVED' },
  RELEASE: { RESERVED: 'AVAILABLE' },
  LOAN: { AVAILABLE: 'ON_LOAN', RESERVED: 'ON_LOAN' },
  RETURN: { ON_LOAN: 'AVAILABLE', LOST: 'AVAILABLE' },
  LOSS: { AVAILABLE: 'LOST', ON_LOAN: 'LOST' },
  // A reviewer corrected a loss to a condition fact (DAMAGED): the copy is not
  // lost after all and is back in circulation (see planLossCustody).
  CORRECTION: { LOST: 'AVAILABLE' },
  RETIRE: { AVAILABLE: 'RETIRED', LOST: 'RETIRED' },
};

/**
 * At most one valid transition per version: a claim made against a stale
 * version is a CONFLICT (stored, never dropped); an impossible transition is
 * refused. FR-008, FR-013.
 */
export function decideCustodyTransition(
  snapshot: CustodySnapshot,
  claim: CustodyClaim,
): CustodyDecision {
  if (claim.expectedVersion !== snapshot.version) {
    return {
      outcome: 'CONFLICT',
      reason: 'VERSION_STALE',
      currentVersion: snapshot.version,
      currentState: snapshot.state,
    };
  }
  const to = CUSTODY_TRANSITIONS[claim.event][snapshot.state];
  if (to === undefined) {
    return { outcome: 'REFUSE', reason: 'ILLEGAL_TRANSITION' };
  }
  if (
    claim.event === 'LOAN' &&
    snapshot.state === 'RESERVED' &&
    (!claim.claimant || claim.claimant !== claim.reservationHolder)
  ) {
    return { outcome: 'REFUSE', reason: 'RESERVED_FOR_OTHER' };
  }
  return {
    outcome: 'APPLY',
    from: snapshot.state,
    to,
    nextVersion: snapshot.version + 1,
  };
}

export type CustodyClaimResult =
  | {
      intentId: string;
      outcome: 'COMMITTED';
      from: LibraryCustodyState;
      to: LibraryCustodyState;
      resultingVersion: number;
    }
  | {
      intentId: string;
      outcome: 'CONFLICTED';
      reason: 'VERSION_STALE';
      currentVersion: number;
      currentState: LibraryCustodyState;
    }
  | { intentId: string; outcome: 'REFUSED'; reason: string };

/**
 * Reconcile claims that arrive in sequence (an offline device syncing late, or
 * two desks racing). The first valid claim moves the snapshot; each loser is
 * retained as CONFLICTED with its reason.
 */
export function reconcileCustodyClaims(
  initial: CustodySnapshot,
  claims: ReadonlyArray<CustodyClaim & { intentId: string }>,
): { snapshot: CustodySnapshot; results: CustodyClaimResult[] } {
  let snapshot = initial;
  const results: CustodyClaimResult[] = [];
  for (const claim of claims) {
    const decision = decideCustodyTransition(snapshot, claim);
    if (decision.outcome === 'APPLY') {
      snapshot = { state: decision.to, version: decision.nextVersion };
      results.push({
        intentId: claim.intentId,
        outcome: 'COMMITTED',
        from: decision.from,
        to: decision.to,
        resultingVersion: decision.nextVersion,
      });
    } else if (decision.outcome === 'CONFLICT') {
      results.push({
        intentId: claim.intentId,
        outcome: 'CONFLICTED',
        reason: decision.reason,
        currentVersion: decision.currentVersion,
        currentState: decision.currentState,
      });
    } else {
      results.push({
        intentId: claim.intentId,
        outcome: 'REFUSED',
        reason: decision.reason,
      });
    }
  }
  return { snapshot, results };
}

// ---------------------------------------------------------------------------
// Availability is derived, never stored (FR-008).
// ---------------------------------------------------------------------------

export type CustodyCounts = Partial<Record<LibraryCustodyState, number>>;

/**
 * `lapsedHolds` is how many RESERVED copies hold only a reservation whose time
 * has passed: expiry releases capacity (FR-019), so until the sweep records that
 * release such a copy counts as available, never as reserved. It is a read-side
 * derivation; it writes nothing and a copy can be at most reserved once.
 */
export function deriveTitleAvailability(
  counts: CustodyCounts,
  lapsedHolds = 0,
) {
  const n = (state: LibraryCustodyState) =>
    Math.max(0, Math.trunc(counts[state] ?? 0));
  const lapsed = Number.isFinite(lapsedHolds)
    ? Math.min(Math.max(0, Math.trunc(lapsedHolds)), n('RESERVED'))
    : 0;
  const available = n('AVAILABLE') + lapsed;
  const reserved = n('RESERVED') - lapsed;
  const onLoan = n('ON_LOAN');
  return {
    available,
    reserved,
    onLoan,
    lost: n('LOST'),
    retired: n('RETIRED'),
    circulating: available + reserved + onLoan,
  };
}

// ---------------------------------------------------------------------------
// Digital licences: rights come only from an active seat (FR-016).
// ---------------------------------------------------------------------------

export interface LicenceSeatInput {
  readonly concurrencyLimit: number;
  readonly activeSeats: number;
  readonly expiresAt: Date;
  readonly now: Date;
}

export function deriveLicenceSeats(input: LicenceSeatInput) {
  const expired = input.expiresAt.getTime() <= input.now.getTime();
  const seatsInUse = Math.max(0, Math.trunc(input.activeSeats));
  const seatsFree = expired
    ? 0
    : Math.max(0, Math.trunc(input.concurrencyLimit) - seatsInUse);
  return {
    expired,
    seatsInUse,
    seatsFree,
    exhausted: !expired && seatsFree === 0,
    newAccessAllowed: !expired && seatsFree > 0,
    // An expired or exhausted licence never blocks a required return.
    reconciliationAllowed: true,
  };
}

/** A title or a physical copy confers no digital right; only a licence seat does. */
export function digitalAccessAllowed(basis: {
  hasTitle: boolean;
  hasPhysicalCopy: boolean;
  licence: LicenceSeatInput | null;
}): boolean {
  return basis.licence
    ? deriveLicenceSeats(basis.licence).newAccessAllowed
    : false;
}

export type LicenceTermsPlan =
  | { ok: true }
  | {
      ok: false;
      reason:
        'ENTITLEMENT_REQUIRED' | 'LIMIT_NOT_POSITIVE' | 'EXPIRY_NOT_FUTURE';
    };

export function planLicenceTerms(input: {
  entitlementRef: string;
  concurrencyLimit: number;
  expiresAt: Date;
  now: Date;
}): LicenceTermsPlan {
  if (input.entitlementRef.trim().length === 0) {
    return { ok: false, reason: 'ENTITLEMENT_REQUIRED' };
  }
  if (!Number.isInteger(input.concurrencyLimit) || input.concurrencyLimit < 1) {
    return { ok: false, reason: 'LIMIT_NOT_POSITIVE' };
  }
  if (input.expiresAt.getTime() <= input.now.getTime()) {
    return { ok: false, reason: 'EXPIRY_NOT_FUTURE' };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Reservations: a claim on capacity, never a loan or a handover (FR-019).
// ---------------------------------------------------------------------------

/**
 * Provisional PLATFORM safety ceilings on how far ahead a hold may end. The hold
 * length itself is school policy (LB-07) and is never defaulted: these bound
 * abuse (a learner holding every available copy to the year 2100), they are not
 * the policy. An approved school policy row replaces them before any profile
 * enables a library row (activation blocker, spec Release Status).
 */
export const LIBRARY_HOLD_CEILING_DAYS = {
  /** A borrower reserving for themselves. */
  SELF_SERVICE: 14,
  /** A desk role reserving for a borrower. */
  DESK: 366,
} as const;

export type ReservationTermsPlan =
  | {
      ok: true;
      effectiveExpiresAt: Date;
      createsLoan: false;
      physicalHandover: false;
    }
  | {
      ok: false;
      reason: 'EXPIRY_NOT_FUTURE' | 'EXPIRY_TOO_FAR' | 'LICENCE_EXPIRED';
    };

/** The hold length is school policy (LB-07): the caller states it, we only bound it. */
export function planReservationTerms(input: {
  kind: LibraryTargetKind;
  expiresAt: Date;
  licenceExpiresAt?: Date;
  now: Date;
  /** Latest permitted hold end, in days from `now`; absent means unbounded (D2 callers only). */
  maxHoldDays?: number;
}): ReservationTermsPlan {
  if (input.expiresAt.getTime() <= input.now.getTime()) {
    return { ok: false, reason: 'EXPIRY_NOT_FUTURE' };
  }
  if (
    input.maxHoldDays !== undefined &&
    input.expiresAt.getTime() >
      input.now.getTime() + input.maxHoldDays * 86_400_000
  ) {
    return { ok: false, reason: 'EXPIRY_TOO_FAR' };
  }
  let effective = input.expiresAt;
  if (input.kind === 'LICENCE' && input.licenceExpiresAt) {
    if (input.licenceExpiresAt.getTime() <= input.now.getTime()) {
      return { ok: false, reason: 'LICENCE_EXPIRED' };
    }
    if (input.licenceExpiresAt.getTime() < effective.getTime()) {
      effective = input.licenceExpiresAt;
    }
  }
  return {
    ok: true,
    effectiveExpiresAt: effective,
    createsLoan: false,
    physicalHandover: false,
  };
}

/** Cancel and expiry release capacity exactly once however often replayed. */
export function planReservationRelease(reservation: { state: string }) {
  return {
    apply: reservation.state === 'active',
    createsLoan: false as const,
    physicalHandover: false as const,
  };
}

// ---------------------------------------------------------------------------
// Loans and returns.
// ---------------------------------------------------------------------------

export interface LoanCommitFacts {
  readonly callerOrganizationId: string;
  readonly copyOrganizationId: string;
  readonly borrowerOrganizationId: string;
  readonly borrowerRef: string;
  readonly copyId: string;
  readonly copyState: LibraryCustodyState;
  readonly reservation?: {
    readonly kind: LibraryTargetKind;
    readonly state: string;
    readonly holderRef: string;
    readonly expiresAt: Date;
    readonly targetId: string;
  } | null;
  readonly now: Date;
}

export type LoanCommitPlan =
  | {
      ok: true;
      expectedState: 'AVAILABLE' | 'RESERVED';
      fulfilsReservation: boolean;
    }
  | {
      ok: false;
      reason:
        | 'WRONG_SCHOOL'
        | 'LICENCE_MISMATCH'
        | 'STALE_RESERVATION'
        | 'RESERVED_FOR_OTHER'
        | 'NOT_AVAILABLE';
    };

/** One authorised borrower, one copy, same school, current reservation (FR-017). */
export function planLoanCommit(facts: LoanCommitFacts): LoanCommitPlan {
  if (
    facts.copyOrganizationId !== facts.callerOrganizationId ||
    facts.borrowerOrganizationId !== facts.callerOrganizationId
  ) {
    return { ok: false, reason: 'WRONG_SCHOOL' };
  }
  const reservation = facts.reservation;
  if (reservation) {
    if (reservation.kind !== 'COPY') {
      return { ok: false, reason: 'LICENCE_MISMATCH' };
    }
    if (
      reservation.state !== 'active' ||
      reservation.expiresAt.getTime() <= facts.now.getTime() ||
      reservation.holderRef !== facts.borrowerRef ||
      reservation.targetId !== facts.copyId ||
      facts.copyState !== 'RESERVED'
    ) {
      return { ok: false, reason: 'STALE_RESERVATION' };
    }
    return { ok: true, expectedState: 'RESERVED', fulfilsReservation: true };
  }
  if (facts.copyState === 'RESERVED') {
    return { ok: false, reason: 'RESERVED_FOR_OTHER' };
  }
  if (facts.copyState !== 'AVAILABLE') {
    return { ok: false, reason: 'NOT_AVAILABLE' };
  }
  return { ok: true, expectedState: 'AVAILABLE', fulfilsReservation: false };
}

/**
 * A return is independent of fines and debt: the only inputs are the loan's own
 * return state and an optional condition dispute, which is recorded as a
 * separate fact (FR-020). Fine and debt state are deliberately not parameters.
 */
export function planReturn(input: {
  loanReturnedAt: Date | null;
  conditionDisputed?: boolean;
}) {
  const replay = input.loanReturnedAt !== null;
  return {
    action: replay ? ('REPLAY' as const) : ('RECORD' as const),
    releasesAvailability: !replay,
    conditionDispute:
      !replay && input.conditionDisputed === true
        ? ('SEPARATE_FACT' as const)
        : ('NONE' as const),
  };
}

// ---------------------------------------------------------------------------
// Durable intents: a retry reproduces the first effect (FR-003).
// ---------------------------------------------------------------------------

export interface IntentFacts {
  readonly operation: string;
  readonly actorId: string;
  readonly digest: string;
}

export type IntentReplayPlan =
  | { action: 'EXECUTE' }
  | { action: 'REPLAY'; resultId: string | null }
  | { action: 'REJECT'; reason: 'INTENT_REUSED_WITH_DIFFERENT_REQUEST' };

export function planIntentReplay(
  existing: (IntentFacts & { resultId: string | null }) | null,
  incoming: IntentFacts,
): IntentReplayPlan {
  if (existing === null) return { action: 'EXECUTE' };
  if (
    existing.operation !== incoming.operation ||
    existing.actorId !== incoming.actorId ||
    existing.digest !== incoming.digest
  ) {
    return { action: 'REJECT', reason: 'INTENT_REUSED_WITH_DIFFERENT_REQUEST' };
  }
  return { action: 'REPLAY', resultId: existing.resultId };
}

// ---------------------------------------------------------------------------
// Time: a date never decides loss, fine or a record block (FR-018).
// ---------------------------------------------------------------------------

const CALENDAR_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

function calendarDayNumber(value: string): number {
  const match = CALENDAR_DAY.exec(value);
  if (!match) throw new RangeError('expected a YYYY-MM-DD calendar day');
  const parsed = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  return Math.round(parsed / 86_400_000);
}

export function classifyOverdue(dueOn: string, today: string) {
  const daysOverdue = Math.max(
    0,
    calendarDayNumber(today) - calendarDayNumber(dueOn),
  );
  return {
    overdue: daysOverdue > 0,
    daysOverdue,
    impliesLoss: false as const,
    impliesFine: false as const,
    blocksEducationalRecords: false as const,
  };
}

// ---------------------------------------------------------------------------
// Losses: an explicit human fact, reviewed by someone else, corrected by append.
// ---------------------------------------------------------------------------

export type LibraryLossKind = 'LOST' | 'DAMAGED';

export type LossRecordPlan =
  | {
      ok: true;
      kind: LibraryLossKind;
      balanceEffect: 'NONE';
      obligationCreated: false;
    }
  | { ok: false; reason: 'AUTOMATIC_LOSS_FORBIDDEN' };

export function planLossRecord(input: {
  trigger: 'HUMAN_OPERATION' | 'DUE_DATE_PASSED' | 'MISSING_RETURN' | 'JOB';
  kind: LibraryLossKind;
}): LossRecordPlan {
  if (input.trigger !== 'HUMAN_OPERATION') {
    return { ok: false, reason: 'AUTOMATIC_LOSS_FORBIDDEN' };
  }
  return {
    ok: true,
    kind: input.kind,
    balanceEffect: 'NONE',
    obligationCreated: false,
  };
}

export type LossReviewPlan =
  | {
      ok: true;
      nextVersion: number;
      supersedesVersion: number;
      kind: LibraryLossKind;
      priorEvidenceRetained: Readonly<Record<string, unknown>>;
    }
  | { ok: false; reason: 'REVIEWER_CONFLICT' | 'CORRECTION_REQUIRED' };

export function planLossReview(input: {
  prior: {
    version: number;
    kind: LibraryLossKind;
    recordedBy: string;
    custodyEvidence: Readonly<Record<string, unknown>>;
  };
  reviewer: string;
  decision: 'CONFIRM' | 'CORRECT';
  correctedKind?: LibraryLossKind;
}): LossReviewPlan {
  if (input.reviewer === input.prior.recordedBy) {
    return { ok: false, reason: 'REVIEWER_CONFLICT' };
  }
  if (input.decision === 'CORRECT' && !input.correctedKind) {
    return { ok: false, reason: 'CORRECTION_REQUIRED' };
  }
  return {
    ok: true,
    nextVersion: input.prior.version + 1,
    supersedesVersion: input.prior.version,
    kind:
      input.decision === 'CORRECT'
        ? (input.correctedKind as LibraryLossKind)
        : input.prior.kind,
    priorEvidenceRetained: input.prior.custodyEvidence,
  };
}

export type LossCustodyPlan =
  | { action: 'NONE' }
  | { action: 'RESTORE'; event: 'CORRECTION'; from: 'LOST'; to: 'AVAILABLE' }
  | { action: 'MARK_LOST'; event: 'LOSS'; from: ('AVAILABLE' | 'ON_LOAN')[] }
  | { action: 'REFUSE'; reason: 'COPY_NOT_LOSSABLE' };

/**
 * What a loss review does to custody (FR-018): custody follows the corrected fact.
 *  - LOST corrected to DAMAGED: the copy was not lost. With no open loan it goes
 *    LOST -> AVAILABLE (a mistaken report on a shelf copy is not a dead end); with
 *    an open loan nothing moves here, the borrower's return releases it (RETURN
 *    already permits LOST -> AVAILABLE).
 *  - DAMAGED corrected to LOST: the copy is marked lost by the same transition a
 *    first report uses (AVAILABLE or ON_LOAN only); a reserved, retired or
 *    already-moved copy refuses, exactly as recording a loss would.
 *  - A confirmation, or a correction to the same kind, changes nothing.
 * The review never creates a fine or an obligation (FR-009).
 */
export function planLossCustody(input: {
  priorKind: LibraryLossKind;
  newKind: LibraryLossKind;
  copyState: LibraryCustodyState;
  hasOpenLoan: boolean;
}): LossCustodyPlan {
  if (input.priorKind === input.newKind) return { action: 'NONE' };
  if (input.newKind === 'DAMAGED') {
    return input.copyState === 'LOST' && !input.hasOpenLoan
      ? {
          action: 'RESTORE',
          event: 'CORRECTION',
          from: 'LOST',
          to: 'AVAILABLE',
        }
      : { action: 'NONE' };
  }
  if (input.copyState === 'LOST') return { action: 'NONE' };
  return input.copyState === 'AVAILABLE' || input.copyState === 'ON_LOAN'
    ? { action: 'MARK_LOST', event: 'LOSS', from: ['AVAILABLE', 'ON_LOAN'] }
    : { action: 'REFUSE', reason: 'COPY_NOT_LOSSABLE' };
}

// ---------------------------------------------------------------------------
// Money: exact minor units plus one currency, never floating point (SC-005).
// ---------------------------------------------------------------------------

/**
 * ISO 4217 minor-unit exponents (not CLDR display digits, which differ for a
 * few currencies such as SOS and MGA). Anything not listed has exponent 2. The
 * migration backfill uses the identical table.
 */
const EXPONENT_0 = new Set(
  'BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX UYI VND VUV XAF XOF XPF'.split(
    ' ',
  ),
);
const EXPONENT_3 = new Set('BHD IQD JOD KWD LYD OMR TND'.split(' '));
const EXPONENT_4 = new Set(['CLF', 'UYW']);

export function libraryCurrencyExponent(currency: string): number {
  if (EXPONENT_0.has(currency)) return 0;
  if (EXPONENT_3.has(currency)) return 3;
  if (EXPONENT_4.has(currency)) return 4;
  return 2;
}

export function formatMinorUnits(
  amountMinor: number, // justified: exact integer minor currency units (FR-009), never a float
  currency: string,
): string {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError('amountMinor must be an exact integer');
  }
  const exponent = libraryCurrencyExponent(currency);
  const sign = amountMinor < 0 ? '-' : '';
  const digits = String(Math.abs(amountMinor)).padStart(exponent + 1, '0');
  if (exponent === 0) return `${sign}${digits}`;
  return `${sign}${digits.slice(0, -exponent)}.${digits.slice(-exponent)}`;
}

// ---------------------------------------------------------------------------
// Fines: only under a school-signed policy version (LB-07), nothing defaulted.
// ---------------------------------------------------------------------------

export type LateAppealRule = 'REFUSE' | 'ACCEPT_FOR_REVIEW';

export interface FinePolicyVersion {
  readonly policyVersion: string;
  readonly currency: string;
  readonly capMinor: number;
  readonly appealWindowDays: number;
  readonly lateAppealRule: LateAppealRule;
  readonly approvedAt: Date;
  readonly approvedBy: string;
}

export type FinePolicyParse =
  { ok: true; policy: FinePolicyVersion } | { ok: false; reasons: string[] };

const MAX_MINOR = 2_000_000_000;

export function parseFinePolicyVersion(input: unknown): FinePolicyParse {
  if (typeof input !== 'object' || input === null) {
    return { ok: false, reasons: ['POLICY_VERSION_REQUIRED'] };
  }
  const row = input as Record<string, unknown>;
  const reasons: string[] = [];
  const policyVersion =
    typeof row.policy_version === 'string' ? row.policy_version.trim() : '';
  if (policyVersion.length === 0 || policyVersion.length > 64) {
    reasons.push('POLICY_VERSION_REQUIRED');
  }
  const currency = typeof row.currency === 'string' ? row.currency : '';
  if (!/^[A-Z]{3}$/.test(currency)) reasons.push('CURRENCY_INVALID');
  const capMinor = row.cap_minor;
  if (
    typeof capMinor !== 'number' ||
    !Number.isInteger(capMinor) ||
    capMinor < 0 ||
    capMinor > MAX_MINOR
  ) {
    reasons.push('CAP_INVALID');
  }
  const windowDays = row.appeal_window_days;
  if (
    typeof windowDays !== 'number' ||
    !Number.isInteger(windowDays) ||
    windowDays < 0 ||
    windowDays > 365
  ) {
    reasons.push('APPEAL_WINDOW_INVALID');
  }
  const rule = row.late_appeal_rule;
  if (rule !== 'REFUSE' && rule !== 'ACCEPT_FOR_REVIEW') {
    reasons.push('LATE_RULE_INVALID');
  }
  const approvedAt =
    row.approved_at instanceof Date || typeof row.approved_at === 'string'
      ? new Date(row.approved_at)
      : null;
  if (approvedAt === null || Number.isNaN(approvedAt.getTime())) {
    reasons.push('NOT_APPROVED');
  }
  const approvedBy = typeof row.approved_by === 'string' ? row.approved_by : '';
  if (approvedBy.length === 0) reasons.push('APPROVER_REQUIRED');
  if (reasons.length > 0) return { ok: false, reasons };
  return {
    ok: true,
    policy: {
      policyVersion,
      currency,
      capMinor: capMinor as number,
      appealWindowDays: windowDays as number,
      lateAppealRule: rule as LateAppealRule,
      approvedAt: approvedAt as Date,
      approvedBy,
    },
  };
}

export type FineAssessmentRefusal =
  | 'AMOUNT_INVALID'
  | 'NO_APPROVED_POLICY_VERSION'
  | 'CURRENCY_MISMATCH'
  | 'SOURCE_NOT_ELIGIBLE'
  | 'SCOPE_MISMATCH'
  | 'NO_HEADROOM';

export type FineAssessmentPlan =
  | {
      ok: true;
      bind: {
        currency: string;
        policyVersion: string;
        sourceKind: 'LOAN' | 'LOSS';
        amountMinor: number; // justified: exact integer minor currency units (FR-009), never a float
        headroomRemainingMinor: number;
      };
      blocksReturn: false;
      blocksEducationalRecords: false;
    }
  | { ok: false; status: 422; reason: FineAssessmentRefusal };

const refuseFine = (reason: FineAssessmentRefusal): FineAssessmentPlan => ({
  ok: false,
  status: 422,
  reason,
});

/**
 * One exact obligation bound to currency, approved policy version, eligible
 * source and remaining headroom; anything else is a 422 and no obligation.
 */
export function planFineAssessment(input: {
  policy: unknown;
  schoolCurrency: string;
  requestCurrency: string;
  amountMinor: number; // justified: exact integer minor currency units (FR-009), never a float
  source: {
    kind: 'LOAN' | 'LOSS';
    reviewed: boolean;
    borrowerSameSchool: boolean;
  };
  assessedSoFarMinor: number;
}): FineAssessmentPlan {
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor < 1) {
    return refuseFine('AMOUNT_INVALID');
  }
  const parsed = parseFinePolicyVersion(input.policy);
  if (!parsed.ok) return refuseFine('NO_APPROVED_POLICY_VERSION');
  const { policy } = parsed;
  if (
    policy.currency !== input.schoolCurrency ||
    policy.currency !== input.requestCurrency
  ) {
    return refuseFine('CURRENCY_MISMATCH');
  }
  if (input.source.kind === 'LOSS' && !input.source.reviewed) {
    return refuseFine('SOURCE_NOT_ELIGIBLE');
  }
  if (!input.source.borrowerSameSchool) return refuseFine('SCOPE_MISMATCH');
  const remaining = policy.capMinor - input.assessedSoFarMinor;
  if (remaining <= 0 || input.amountMinor > remaining) {
    return refuseFine('NO_HEADROOM');
  }
  return {
    ok: true,
    bind: {
      currency: policy.currency,
      policyVersion: policy.policyVersion,
      sourceKind: input.source.kind,
      amountMinor: input.amountMinor,
      headroomRemainingMinor: remaining - input.amountMinor,
    },
    blocksReturn: false,
    blocksEducationalRecords: false,
  };
}

// ---------------------------------------------------------------------------
// Appeals: school-local window, policy-defined late rule, reasoned decision.
// ---------------------------------------------------------------------------

function addCalendarDays(day: string, days: number): string {
  const match = CALENDAR_DAY.exec(day) as RegExpExecArray;
  const moved = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days),
  );
  return moved.toISOString().slice(0, 10);
}

function schoolLocalDay(instant: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone }).format(instant);
  } catch {
    return instant.toISOString().slice(0, 10);
  }
}

/**
 * The instant the appeal window CLOSES (exclusive): the start of the school-local
 * day after the last permitted calendar day. Counted in school-local days, not
 * UTC days (INV-TIME-001).
 */
export function computeAppealWindowEnd(
  assessedAt: Date,
  timeZone: string,
  windowDays: number,
): Date {
  if (!Number.isInteger(windowDays) || windowDays < 0) {
    throw new RangeError('windowDays must be a non-negative integer');
  }
  const lastDay = addCalendarDays(
    schoolLocalDay(assessedAt, timeZone),
    windowDays + 1,
  );
  return tenantWallClockToUtc(timeZone, `${lastDay}T00:00`);
}

export type AppealTimeliness =
  'TIMELY' | 'LATE_ACCEPTED_FOR_REVIEW' | 'LATE_REFUSED' | 'LATE_RULE_MISSING';

export function classifyAppealTimeliness(
  filedAt: Date,
  windowClosesAt: Date,
  lateRule: LateAppealRule | undefined,
): AppealTimeliness {
  if (filedAt.getTime() < windowClosesAt.getTime()) return 'TIMELY';
  if (lateRule === 'ACCEPT_FOR_REVIEW') return 'LATE_ACCEPTED_FOR_REVIEW';
  if (lateRule === 'REFUSE') return 'LATE_REFUSED';
  return 'LATE_RULE_MISSING';
}

export type AppealDecisionPlan =
  | { ok: true }
  | { ok: false; reason: 'ASSESSOR_CANNOT_DECIDE' | 'CAPABILITY_REQUIRED' };

/** Neither the assessor nor a holder of a bare role label may decide. */
export function planAppealDecision(input: {
  actorId: string;
  assessorId: string;
  holdsDecideCapability: boolean;
}): AppealDecisionPlan {
  if (input.actorId === input.assessorId) {
    return { ok: false, reason: 'ASSESSOR_CANNOT_DECIDE' };
  }
  if (!input.holdsDecideCapability) {
    return { ok: false, reason: 'CAPABILITY_REQUIRED' };
  }
  return { ok: true };
}

/** The disputed value is preserved verbatim; a reversal appends, never edits. */
export function planAppealOutcome(
  decision: 'UPHOLD' | 'REVERSE',
  obligation: { amountMinor: number; currency: string; ledgerRef: string }, // justified: exact integer minor currency units (FR-009), never a float
) {
  return {
    disputedValue: {
      amountMinor: obligation.amountMinor,
      currency: obligation.currency,
    },
    appends:
      decision === 'REVERSE'
        ? [
            {
              kind: 'REVERSAL' as const,
              amountMinor: obligation.amountMinor,
              currency: obligation.currency,
              reverses: obligation.ledgerRef,
            },
          ]
        : [],
    originalMutated: false as const,
  };
}
