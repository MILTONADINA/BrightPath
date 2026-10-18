/**
 * BPA-LIBRARY D2 — reservation, loan, return planning and intent replay.
 *
 * Pure decisions only: no I/O, no clock, no tenant, secret or provider value.
 * Re-exported unchanged by ./graph-library-policy-helper, which documents the
 * boundary as a whole.
 */
import type {
  LibraryCustodyState,
  LibraryTargetKind,
} from './graph-library-policy-contract-helper';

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
