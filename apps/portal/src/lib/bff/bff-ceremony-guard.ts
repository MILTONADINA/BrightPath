/**
 * Feature 51 FR-004 / US-51.2: browser Auth-ceremony deny in BFF mode.
 *
 * In BFF web-session mode the browser must receive no provider token and must
 * not reach Supabase Auth. Login, logout, refresh, session restore and roles
 * already go through the same-origin BFF. Every other browser-side provider
 * ceremony (sign-up, OAuth, password reset/update, OTP, re-auth, invitation
 * acceptance, ...) is owned by the session features and has no BFF version
 * yet, so here it is denied before any `supabase.auth` call is made.
 *
 * The error carries one coarse code and a neutral user-facing message. It
 * names no signal (no Origin, CSRF, cookie, token or provider detail), so UI
 * code that shows `error.message` stays neutral without further changes.
 * Outside BFF mode the guard is a no-op and current behaviour is unchanged.
 */
import { isBffWebSessionMode } from './bff-mode';

export const BFF_CEREMONY_UNAVAILABLE = 'BFF_CEREMONY_UNAVAILABLE' as const;

export const BFF_CEREMONY_NEUTRAL_MESSAGE =
  'This option is not available here. Please use the main sign-in page or contact your administrator.';

/** Closed list of browser Auth ceremonies that the guard knows about. */
export type BrowserAuthCeremony =
  | 'reauth'
  | 'username-sign-in'
  | 'passkey-otp'
  | 'social-oauth'
  | 'sso-oauth'
  | 'sign-up'
  | 'password-sign-in'
  | 'password-reset-request'
  | 'password-update'
  | 'recovery-listener'
  | 'session-read'
  | 'user-read'
  | 'code-exchange'
  | 'otp-verify'
  | 'otp-resend'
  | 'session-refresh'
  | 'invitation-accept';

export class BffCeremonyUnavailableError extends Error {
  readonly code = BFF_CEREMONY_UNAVAILABLE;

  constructor(readonly ceremony: BrowserAuthCeremony) {
    super(BFF_CEREMONY_NEUTRAL_MESSAGE);
    this.name = 'BffCeremonyUnavailableError';
  }
}

type ModeEnv = Pick<ImportMetaEnv, 'VITE_BFF_WEB_SESSION'>;

/**
 * Throws `BffCeremonyUnavailableError` in BFF mode; returns normally otherwise.
 * Call it immediately before the `supabase.auth` call it protects.
 */
export function assertBrowserAuthCeremonyAllowed(
  name: BrowserAuthCeremony,
  env?: ModeEnv,
): void {
  if (isBffWebSessionMode(env)) {
    throw new BffCeremonyUnavailableError(name);
  }
}

/** True when the ceremony is permitted (BFF mode off). Non-throwing form for listeners. */
export function isBrowserAuthCeremonyAllowed(env?: ModeEnv): boolean {
  return !isBffWebSessionMode(env);
}

export function isBffCeremonyUnavailable(error: unknown): error is BffCeremonyUnavailableError {
  return (
    error instanceof BffCeremonyUnavailableError ||
    (typeof error === 'object' &&
      error !== null &&
      (error as { code?: unknown }).code === BFF_CEREMONY_UNAVAILABLE)
  );
}
