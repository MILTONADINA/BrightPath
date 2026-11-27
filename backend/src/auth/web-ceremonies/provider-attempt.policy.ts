import { ceremonyDigest, digestsEqual } from './ceremony-digest.helper';
import type { ProviderCeremony } from './ceremony-catalogue';

/**
 * Feature 42 FR-001 / US-42.1 (AUTH-WEB-AC-006): pure decision for a
 * provider start/callback attempt. The attempt record binds the digests of
 * the state, the PKCE verifier, the redirect destination, the request origin
 * and an in-flight key; it is single-use and expires after the login-attempt
 * window. Any mismatch is a substitution: the caller invalidates the attempt,
 * sets no cookie, creates no session and emits a signal.
 */

export type ProviderAttemptState = 'PENDING' | 'CONSUMED' | 'INVALIDATED';

export interface ProviderAttemptRecord {
  readonly id: string;
  readonly ceremony: ProviderCeremony;
  readonly stateDigest: string;
  readonly verifierDigest: string;
  readonly redirectDigest: string;
  readonly origin: string;
  readonly flightDigest: string;
  readonly status: ProviderAttemptState;
  readonly expiresAt: Date;
}

export interface ProviderCallbackPresentation {
  readonly ceremony: ProviderCeremony;
  readonly state: string;
  readonly verifier: string;
  readonly redirect: string;
  readonly origin: string;
  readonly flightKey: string;
}

export type ProviderAttemptDenial =
  | 'UNKNOWN_ATTEMPT'
  | 'NOT_PENDING'
  | 'EXPIRED'
  | 'CEREMONY_SUBSTITUTED'
  | 'STATE_SUBSTITUTED'
  | 'VERIFIER_SUBSTITUTED'
  | 'REDIRECT_SUBSTITUTED'
  | 'ORIGIN_MISMATCH'
  | 'FLIGHT_MISMATCH';

export type ProviderAttemptDecision =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: ProviderAttemptDenial };

export const attemptDigests = (ceremony: ProviderCeremony) => ({
  state: (value: string) => ceremonyDigest(`attempt:${ceremony}:state`, value),
  verifier: (value: string) =>
    ceremonyDigest(`attempt:${ceremony}:verifier`, value),
  redirect: (value: string) =>
    ceremonyDigest(`attempt:${ceremony}:redirect`, value),
  flight: (value: string) =>
    ceremonyDigest(`attempt:${ceremony}:flight`, value),
});

/** Exact, constant-time comparison of every bound value. Order is fixed. */
export function decideProviderCallback(
  attempt: ProviderAttemptRecord | null,
  presented: ProviderCallbackPresentation,
  nowMs: number,
): ProviderAttemptDecision {
  const deny = (reason: ProviderAttemptDenial): ProviderAttemptDecision => ({
    ok: false,
    reason,
  });
  if (!attempt) return deny('UNKNOWN_ATTEMPT');
  if (attempt.status !== 'PENDING') return deny('NOT_PENDING');
  if (nowMs >= attempt.expiresAt.getTime()) return deny('EXPIRED');
  if (attempt.ceremony !== presented.ceremony)
    return deny('CEREMONY_SUBSTITUTED');
  const digest = attemptDigests(attempt.ceremony);
  if (!digestsEqual(attempt.stateDigest, digest.state(presented.state)))
    return deny('STATE_SUBSTITUTED');
  if (
    !digestsEqual(attempt.verifierDigest, digest.verifier(presented.verifier))
  )
    return deny('VERIFIER_SUBSTITUTED');
  if (
    !digestsEqual(attempt.redirectDigest, digest.redirect(presented.redirect))
  )
    return deny('REDIRECT_SUBSTITUTED');
  if (attempt.origin !== presented.origin) return deny('ORIGIN_MISMATCH');
  if (!digestsEqual(attempt.flightDigest, digest.flight(presented.flightKey)))
    return deny('FLIGHT_MISMATCH');
  return { ok: true };
}

/**
 * Redirect destinations are portal-relative paths only: an absolute URL,
 * scheme, protocol-relative `//host`, backslash, control character or
 * traversal is refused before any attempt is created.
 */
export function isSafeRedirectPath(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= 512 &&
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !/\\|(?=\p{ASCII})\p{Cc}/u.test(value) &&
    !/(^|\/)\.\.(\/|$)/.test(value) &&
    !/^\/[^/]*:/.test(value)
  );
}
