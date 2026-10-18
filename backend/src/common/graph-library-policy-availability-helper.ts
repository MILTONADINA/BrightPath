/**
 * BPA-LIBRARY D2 — availability and licence seats.
 *
 * Pure decisions only: no I/O, no clock, no tenant, secret or provider value.
 * Re-exported unchanged by ./graph-library-policy-helper, which documents the
 * boundary as a whole.
 */
import type { LibraryCustodyState } from './graph-library-policy-contract-helper';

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
