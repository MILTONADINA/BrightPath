/**
 * Typed reading of the canonical NestJS error envelope
 * `{ success: false, error: { code, message, details } }` for feature 69.
 * Clients discriminate by `code`, never by HTTP status (features/README.md
 * cross-spec convention). A disabled operation and an object outside the
 * caller's scope both read as `not_available`, so the UI never confirms that
 * a hidden object exists.
 */
export const LMS_OFFLINE_ERROR_CODES = {
  quizUnavailable: 'LMS_OFFLINE.QUIZ.UNAVAILABLE',
  printRefused: 'LMS_OFFLINE.PRINT.REFUSED',
  resourceNotFound: 'LMS_OFFLINE.RESOURCE.NOT_FOUND',
  rateLimited: 'LMS_OFFLINE.RATE.LIMITED',
  operationDisabled: 'RELEASE.OPERATION.DISABLED',
  authorityUnavailable: 'RELEASE.AUTHORITY.UNAVAILABLE',
  legacyAuthorityUnavailable: 'RELEASE_AUTHORITY_UNAVAILABLE',
} as const;

export type LmsOfflineErrorKind =
  | 'quiz_unavailable'
  | 'print_refused'
  | 'not_available'
  | 'rate_limited'
  | 'network'
  | 'unknown';

export interface LmsOfflineError {
  kind: LmsOfflineErrorKind;
  code: string | null;
  /** Server-declared recovery key (e.g. `continue_online_when_connected`). */
  recovery: string | null;
}

const NOT_AVAILABLE_CODES = new Set<string>([
  LMS_OFFLINE_ERROR_CODES.resourceNotFound,
  LMS_OFFLINE_ERROR_CODES.operationDisabled,
  LMS_OFFLINE_ERROR_CODES.authorityUnavailable,
  LMS_OFFLINE_ERROR_CODES.legacyAuthorityUnavailable,
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function envelopeOf(error: unknown): Record<string, unknown> | null {
  if (!isRecord(error)) return null;
  const response = error.response;
  if (!isRecord(response)) return null;
  const data = response.data;
  if (!isRecord(data)) return null;
  return isRecord(data.error) ? data.error : data;
}

/** Map any thrown value to a typed, content-free feature-69 error. */
export function toLmsOfflineError(error: unknown): LmsOfflineError {
  if (
    isRecord(error) &&
    !isRecord(error.response) &&
    (error.isAxiosError === true || error.code === 'ERR_NETWORK')
  ) {
    return { kind: 'network', code: null, recovery: null };
  }
  const envelope = envelopeOf(error);
  const code = typeof envelope?.code === 'string' ? envelope.code : null;
  const details = isRecord(envelope?.details) ? envelope.details : null;
  const recovery =
    typeof details?.recovery === 'string' ? details.recovery : null;
  if (code === LMS_OFFLINE_ERROR_CODES.quizUnavailable) {
    return { kind: 'quiz_unavailable', code, recovery };
  }
  if (code === LMS_OFFLINE_ERROR_CODES.printRefused) {
    return { kind: 'print_refused', code, recovery: null };
  }
  if (code === LMS_OFFLINE_ERROR_CODES.rateLimited) {
    return { kind: 'rate_limited', code, recovery: null };
  }
  if (code !== null && NOT_AVAILABLE_CODES.has(code)) {
    return { kind: 'not_available', code, recovery: null };
  }
  return { kind: 'unknown', code, recovery: null };
}

/** Recovery keys the portal knows how to present; any other is ignored. */
export const KNOWN_QUIZ_RECOVERY = new Set<string>([
  'continue_online_when_connected',
]);
