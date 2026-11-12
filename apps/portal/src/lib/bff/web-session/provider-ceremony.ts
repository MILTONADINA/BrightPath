/**
 * FR-005 (ADR-005, CLAUDE.md rule 3): credential ceremonies that have no BFF
 * route yet (social/OAuth login, OTP, passkey, signup, password reset and
 * update, provider re-authentication, OAuth code exchange) fail closed in BFF
 * mode with a typed `unavailable` result. They never fall back to supabase-js.
 *
 * The supabase-direct transitional path (dev/test only) keeps its existing
 * provider calls; callers branch on `isBffSessionMode()` before touching them.
 */
export type BffUnavailableCeremony =
  | 'oauth'
  | 'otp'
  | 'passkey'
  | 'signup'
  | 'password-reset'
  | 'password-update'
  | 'reauth'
  | 'code-exchange'
  | 'username-login'
  | 'impersonation';

/** Opaque public copy: it names no provider and discloses no account state. */
export const BFF_CEREMONY_UNAVAILABLE_MESSAGE =
  'This sign-in option is not available yet. Please contact your school administrator.';

export class BffCeremonyUnavailableError extends Error {
  readonly kind = 'unavailable' as const;
  readonly ceremony: BffUnavailableCeremony;

  constructor(ceremony: BffUnavailableCeremony) {
    super(BFF_CEREMONY_UNAVAILABLE_MESSAGE);
    this.name = 'BffCeremonyUnavailableError';
    this.ceremony = ceremony;
  }
}

export interface BffCeremonyUnavailableResult {
  readonly data: null;
  readonly error: BffCeremonyUnavailableError;
}

/** Supabase-shaped `{ data, error }` result for call sites that destructure one. */
export function ceremonyUnavailable(ceremony: BffUnavailableCeremony): BffCeremonyUnavailableResult {
  return Object.freeze({ data: null, error: new BffCeremonyUnavailableError(ceremony) });
}

export function isBffCeremonyUnavailable(error: unknown): error is BffCeremonyUnavailableError {
  return error instanceof BffCeremonyUnavailableError;
}
