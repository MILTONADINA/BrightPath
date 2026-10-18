/**
 * BPA-LIBRARY D2 — custody decisions and claim reconciliation.
 *
 * Pure decisions only: no I/O, no clock, no tenant, secret or provider value.
 * Re-exported unchanged by ./graph-library-policy-helper, which documents the
 * boundary as a whole.
 */
import type {
  LibraryCustodyEvent,
  LibraryCustodyState,
} from './graph-library-policy-contract-helper';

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
