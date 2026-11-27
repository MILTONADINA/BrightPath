/**
 * Feature 14 shared failure reading for the operator and withdrawal screens.
 *
 * Clients discriminate failures by the envelope `code` from the NestJS
 * exception filter (`{ error: { code } }`, or a bare `{ code }`), never by the
 * HTTP status (features/README.md cross-spec convention). A call that got no
 * response at all has an UNKNOWN outcome (lost response): the screen says
 * "not confirmed" and offers a retry of the same intent, never success.
 */

function responseOf(error: unknown): { data?: unknown } | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const response = (error as { response?: unknown }).response;
  return typeof response === 'object' && response !== null
    ? (response as { data?: unknown })
    : undefined;
}

/** True when the server answered at all. False means the outcome is unknown (lost response). */
export function hasServerResponse(error: unknown): boolean {
  return responseOf(error) !== undefined;
}

/** Envelope code from the NestJS exception filter, or null when absent. */
export function envelopeCode(error: unknown): string | null {
  const data = responseOf(error)?.data;
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  const candidate =
    typeof nested === 'object' && nested !== null
      ? (nested as { code?: unknown }).code
      : (data as { code?: unknown }).code;
  return typeof candidate === 'string' && candidate.trim() !== '' ? candidate : null;
}

/** Codes shared by every feature 14 screen (backend/src/common/errors/error-codes.ts). */
export const SHARED_ERROR_CODES = {
  NOT_FOUND: 'PERSISTENCE.RESOURCE.NOT_FOUND',
  INTENT_REUSED: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
  OPERATION_DISABLED: 'RELEASE.OPERATION.DISABLED',
  RELEASE_AUTHORITY_UNAVAILABLE_LEGACY: 'RELEASE_AUTHORITY_UNAVAILABLE',
  RELEASE_AUTHORITY_UNAVAILABLE: 'RELEASE.AUTHORITY.UNAVAILABLE',
  VALIDATION_FAILED: 'VALIDATION.FAILED',
  VALIDATION_FIELD_INVALID: 'VALIDATION.FIELD_INVALID',
  FORBIDDEN: 'FORBIDDEN',
  /** RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001). */
  OPERATION_NOT_PERMITTED: 'OPERATION.NOT_PERMITTED',
  ROLE_INSUFFICIENT: 'AUTH.ROLE.INSUFFICIENT',
  UNAUTHORIZED: 'UNAUTHORIZED',
  TOKEN_EXPIRED: 'AUTH.TOKEN.EXPIRED',
  SESSION_EXPIRED: 'AUTH.SESSION.EXPIRED',
  RATE_LIMITED: 'TOO_MANY_REQUESTS',
} as const;

const C = SHARED_ERROR_CODES;

export const DENIED_CODES: readonly string[] = [
  C.FORBIDDEN,
  C.OPERATION_NOT_PERMITTED,
  C.ROLE_INSUFFICIENT,
];
export const SESSION_CODES: readonly string[] = [C.UNAUTHORIZED, C.TOKEN_EXPIRED, C.SESSION_EXPIRED];
/** The single disabled-operation response, in its target and its current spellings. */
export const DISABLED_CODES: readonly string[] = [
  C.OPERATION_DISABLED,
  C.RELEASE_AUTHORITY_UNAVAILABLE,
  C.RELEASE_AUTHORITY_UNAVAILABLE_LEGACY,
];
