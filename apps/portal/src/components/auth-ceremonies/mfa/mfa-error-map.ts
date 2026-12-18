/**
 * FR-004 / US-05.4: maps a BFF MFA failure to one ceremony error kind.
 *
 * Clients discriminate by the response `code`, never by HTTP status (spec,
 * cross-spec API conventions). The only non-code input is whether a response
 * arrived at all: with no response (or no parsable code) the effect is
 * unknown, so the caller keeps the same intent id and a retry is safe.
 */
import { MFA_MESSAGES, type MfaErrorKind } from './mfa-messages';

export type MfaAction = 'enroll' | 'verify' | 'challenge' | 'replace' | 'remove';

export interface MfaCeremonyError {
  kind: MfaErrorKind;
  /** Server code when one arrived; never contains factor material. */
  code: string | null;
  message: string;
  /** True when the same intent id must be reused on the next attempt. */
  keepIntent: boolean;
}

const BY_CODE: Record<string, MfaErrorKind> = {
  STEP_UP_REQUIRED: 'step-up',
  'AUTH.MFA.REQUIRED': 'step-up',
  'AUTH.REAUTH.REQUIRED': 'step-up',
  UNAUTHORIZED: 'step-up',
  'AUTH.CEREMONY.CONFLICT': 'concurrent-setup',
  'AUTH.MFA.FALLBACK_DENIED': 'no-weaker-fallback',
  'AUTH.MFA.LAST_FACTOR': 'last-factor',
  'RELEASE.OPERATION.DISABLED': 'disabled',
  // INV-SEC-275: the native /auth/mfa/* routes refuse the portal session
  // channel; for this surface the operation is not available.
  'AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED': 'disabled',
  RELEASE_AUTHORITY_UNAVAILABLE: 'disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'disabled',
  NOT_FOUND: 'disabled',
  'AUTH.CEREMONY.BUDGET_EXHAUSTED': 'throttled',
  TOO_MANY_REQUESTS: 'throttled',
  'AUTH.CEREMONY.UNAVAILABLE': 'unavailable',
  SERVICE_UNAVAILABLE: 'not-confirmed',
  BAD_GATEWAY: 'not-confirmed',
  INTERNAL_SERVER_ERROR: 'not-confirmed',
};

/** Kinds where the server may or may not have applied the effect. */
const KEEP_INTENT: ReadonlySet<MfaErrorKind> = new Set(['not-confirmed', 'unavailable', 'offline']);

/** Reads `code` from either `{ code }` or the `{ error: { code } }` envelope. */
export function readErrorCode(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as { code?: unknown; error?: { code?: unknown } };
  if (typeof b.code === 'string' && b.code.trim() !== '') return b.code;
  if (typeof b.error?.code === 'string' && b.error.code.trim() !== '') return b.error.code;
  return null;
}

function kindFor(action: MfaAction, code: string | null): MfaErrorKind {
  if (code === null) return 'not-confirmed';
  // A refused challenge is a rejected (or replayed) code; elsewhere generic.
  // The BFF answers a wrong or replayed code with AUTH.MFA.VERIFICATION_FAILED
  // (bff-ceremonies-client maps the same code to code_invalid).
  if (code === 'AUTH.CEREMONY.REFUSED' || code === 'AUTH.MFA.VERIFICATION_FAILED')
    return action === 'challenge' || action === 'verify' ? 'code-rejected' : 'generic';
  return BY_CODE[code] ?? 'generic';
}

export function mapMfaError(action: MfaAction, code: string | null): MfaCeremonyError {
  const kind = kindFor(action, code);
  return { kind, code, message: MFA_MESSAGES.errors[kind], keepIntent: KEEP_INTENT.has(kind) };
}

export function offlineError(): MfaCeremonyError {
  return { kind: 'offline', code: null, message: MFA_MESSAGES.errors.offline, keepIntent: true };
}
