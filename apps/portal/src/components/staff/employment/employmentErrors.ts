/**
 * feature-17 error classification. Clients discriminate by the envelope
 * `code`, never by HTTP status (cross-spec API convention 3): the disabled
 * operation answers 404 like a real not-found, so status alone would lie.
 */

export type EmploymentErrorKind =
  | 'disabled'
  | 'denied'
  | 'stepUp'
  | 'notFound'
  | 'overlap'
  | 'versionConflict'
  | 'exitConflict'
  | 'intentReused'
  | 'proofRequired'
  | 'unverifiedLinkage'
  | 'invalid'
  | 'rateLimited'
  | 'network'
  | 'server';

export interface EmploymentError {
  kind: EmploymentErrorKind;
  code: string | null;
  requestId: string | null;
  /** Plain, locale-neutral sentence safe to show; never server internals. */
  message: string;
}

/** Codes that mean "this operation is not available": a disabled state, not an error. */
export const DISABLED_CODES: ReadonlySet<string> = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

const CODE_KINDS: Record<string, EmploymentErrorKind> = {
  'AUTH.ROLE.INSUFFICIENT': 'denied',
  'AUTH.MFA.REQUIRED': 'stepUp',
  'AUTH.REAUTH.REQUIRED': 'stepUp',
  'AUTH.ELEVATION.REQUIRED': 'stepUp',
  'SECURITY.STEP_UP.REQUIRED': 'stepUp',
  'EMPLOYMENT.NOT_FOUND': 'notFound',
  'EMPLOYMENT.VERSION.OVERLAP': 'overlap',
  'EMPLOYMENT.VERSION.CONFLICT': 'versionConflict',
  'EMPLOYMENT.EXIT.CONFLICT': 'exitConflict',
  'EMPLOYMENT.EXIT.NOT_CANCELLABLE': 'exitConflict',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'intentReused',
  'EMPLOYMENT.PROOF.REQUIRED': 'proofRequired',
  'EMPLOYMENT.PERIOD.INVALID': 'invalid',
  'EMPLOYMENT.LINKAGE.UNVERIFIED': 'unverifiedLinkage',
};

export const EMPLOYMENT_ERROR_MESSAGES: Record<EmploymentErrorKind, string> = {
  disabled: 'This is not available in this release.',
  denied: 'You do not have access to this information.',
  stepUp: 'Confirm your identity, then try again. Your draft is kept.',
  notFound:
    'That school or record was not found in your scope. Check that the school is the one this person works at.',
  overlap:
    'An active employment already covers these dates for this person at this school. Your draft is kept; change the dates and try again.',
  versionConflict:
    'Someone else changed this record while you were editing. Your draft is kept; reload the record, then reapply your change.',
  exitConflict:
    'An exit is already scheduled, or the exit can no longer be changed. Reload to see its current state.',
  intentReused:
    'This request was already sent with different details. Start a new draft to send a different change.',
  proofRequired: 'Contract proof is required: give the proof class, who issued it and its date.',
  unverifiedLinkage:
    'The link was not recorded: it needs a proof reference and a verifier who is not you.',
  invalid: 'Some details are not valid. Check the highlighted fields and try again.',
  rateLimited: 'Too many requests. Wait a moment, then try again.',
  network:
    'No response was received, so the outcome is unknown. Nothing was saved on this device. Try again while online; a retry cannot create a second record.',
  server: 'Something went wrong on the server. Try again later.',
};

interface ErrorLike {
  response?: {
    status?: number;
    headers?: Record<string, unknown> & { get?: (name: string) => unknown };
    data?: unknown;
  };
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

function readString(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 ? value : null;
}

/** Envelope `{ error: { code } }` first, then a flat `{ code }`. */
export function errorCode(data: unknown): string | null {
  const body = asRecord(data);
  if (!body) return null;
  const nested = asRecord(body.error);
  return readString(nested?.code) ?? readString(body.code);
}

function requestIdOf(error: ErrorLike): string | null {
  const headers = error.response?.headers;
  const fromHeader =
    readString(typeof headers?.get === 'function' ? headers.get('x-request-id') : null) ??
    readString(headers?.['x-request-id']);
  if (fromHeader) return fromHeader;
  const body = asRecord(error.response?.data);
  const nested = asRecord(body?.error);
  return readString(nested?.requestId) ?? readString(body?.requestId);
}

function kindFor(code: string | null, status: number | undefined): EmploymentErrorKind {
  if (code && DISABLED_CODES.has(code)) return 'disabled';
  if (code && CODE_KINDS[code]) return CODE_KINDS[code];
  // Unknown codes fall back to coarse classes; disabled is never inferred from status.
  if (status === undefined) return 'network';
  if (status === 401 || status === 403) return 'denied';
  if (status === 404) return 'notFound';
  if (status === 400 || status === 422) return 'invalid';
  if (status === 429) return 'rateLimited';
  return 'server';
}

export function classifyEmploymentError(error: unknown): EmploymentError {
  const e = (asRecord(error) ?? {}) as ErrorLike;
  const code = errorCode(e.response?.data);
  const kind = kindFor(code, e.response?.status);
  return { kind, code, requestId: requestIdOf(e), message: EMPLOYMENT_ERROR_MESSAGES[kind] };
}

/** Disabled or denied: show the state panel, never the feature content. */
export function isUnavailable(error: EmploymentError | null): boolean {
  return error?.kind === 'disabled' || error?.kind === 'denied';
}

/** Kinds after which the draft stays on screen for the user to correct. */
export function keepsDraft(kind: EmploymentErrorKind): boolean {
  return kind !== 'disabled' && kind !== 'denied';
}
