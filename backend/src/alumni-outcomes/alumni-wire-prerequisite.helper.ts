import { isSupportedCurrencyCode } from '../common/iso-currency';

/**
 * FR-008 / FR-009 / US-49.4. International wire settlement is independently
 * disabled. Even with every prerequisite present it stays disabled until the
 * owner enables it through the release profile; there is no environment
 * switch. Missing, unknown or stale inputs deny any new effect, and a chapter
 * or coarse abroad-location consent never supplies wire authority.
 */
export const WIRE_SETTLEMENT_ENABLED = false as const;

export const WIRE_PREREQUISITE_ELEMENTS = [
  'account_ownership_ref',
  'compliance_ref',
  'fees_fx_ref',
  'callback_reconciliation_ref',
  'refund_recovery_ref',
] as const;

export interface WirePrerequisiteRow {
  country_code: string;
  currency: string;
  account_ownership_ref: string | null;
  compliance_ref: string | null;
  fees_fx_ref: string | null;
  callback_reconciliation_ref: string | null;
  refund_recovery_ref: string | null;
  verified_at: Date | null;
  valid_until: Date | null;
}

export interface WireRequest {
  country_code: string;
  currency: string;
  account_ref: string;
  /** Anything the caller offers as authority (chapter id, consent ref ...). */
  authority_basis?: readonly string[];
}

export type WireDenialReason =
  | 'WIRE_SETTLEMENT_DISABLED'
  | 'UNKNOWN_COUNTRY'
  | 'UNKNOWN_CURRENCY'
  | 'UNKNOWN_ACCOUNT'
  | 'STALE_PREREQUISITE'
  | 'CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY'
  | `MISSING_${Uppercase<(typeof WIRE_PREREQUISITE_ELEMENTS)[number]>}`;

const COUNTRY = /^[A-Z]{2}$/;

export function evaluateWirePrerequisites(
  request: WireRequest,
  prerequisite: WirePrerequisiteRow | null,
  now: Date = new Date(),
): WireDenialReason[] {
  const reasons: WireDenialReason[] = [];
  if (!WIRE_SETTLEMENT_ENABLED) reasons.push('WIRE_SETTLEMENT_DISABLED');
  if (
    (request.authority_basis ?? []).some((b) =>
      /chapter|location|consent/i.test(b),
    )
  ) {
    reasons.push('CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY');
  }
  if (!COUNTRY.test(request.country_code) || !prerequisite) {
    reasons.push('UNKNOWN_COUNTRY');
  }
  if (
    !isSupportedCurrencyCode(request.currency) ||
    (prerequisite && prerequisite.currency !== request.currency)
  ) {
    reasons.push('UNKNOWN_CURRENCY');
  }
  if (!prerequisite) {
    reasons.push('UNKNOWN_ACCOUNT');
    return reasons;
  }
  for (const element of WIRE_PREREQUISITE_ELEMENTS) {
    if (!prerequisite[element]) {
      reasons.push(`MISSING_${element.toUpperCase()}` as WireDenialReason);
    }
  }
  if (
    prerequisite.account_ownership_ref &&
    prerequisite.account_ownership_ref !== request.account_ref
  ) {
    reasons.push('UNKNOWN_ACCOUNT');
  }
  if (
    !prerequisite.verified_at ||
    !prerequisite.valid_until ||
    prerequisite.valid_until.getTime() <= now.getTime()
  ) {
    reasons.push('STALE_PREREQUISITE');
  }
  return reasons;
}

export type WireAttemptState =
  'DENIED' | 'INDETERMINATE' | 'SETTLED' | 'FAILED';

/**
 * Reconciliation stays available for a possible prior effect: only an
 * INDETERMINATE attempt is open, and it is resolved by reconciling the
 * original identity, never by a new attempt.
 */
export function reconciliationOpen(state: WireAttemptState): boolean {
  return state === 'INDETERMINATE';
}
