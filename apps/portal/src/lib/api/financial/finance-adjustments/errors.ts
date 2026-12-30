/**
 * Feature 18 failure classification.
 *
 * The NestJS exception filter answers `{ error: { code, message, details } }`
 * and the request correlation id travels in the `X-Request-Id` header. Screens
 * discriminate by `code`, never by HTTP status (spec, API section); the status
 * is consulted only to fail closed when a response carries no known code.
 */
import { FinanceAdjustmentsWireError } from './money';

export type FinanceAdjustmentsFailureKind =
  | 'denied'
  | 'conflict'
  | 'refused'
  | 'validation'
  | 'not_found'
  | 'rate_limited'
  | 'offline'
  | 'indeterminate'
  | 'error';

export interface FinanceAdjustmentsFailure {
  kind: FinanceAdjustmentsFailureKind;
  /** Stable server code, or a local code when no response arrived. */
  code: string;
  /** Correlation id to quote to support; never a record identifier. */
  requestId: string | null;
  /** Server-supplied structured details, when the code defines any. */
  details: Record<string, unknown> | null;
}

/** The single registered disabled-operation response and capability denial. */
const DENIED_CODES: ReadonlySet<string> = new Set([
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'FINANCE.CAPABILITY.DENIED',
]);

const CONFLICT_CODES: ReadonlySet<string> = new Set([
  'FINANCE.REFERENCE.CONFLICT',
  'FINANCE.INTENT.REUSED_WITH_DIFFERENT_REQUEST',
  'FINANCE.HEADROOM.EXCEEDED',
  'FINANCE.BASE.STALE',
  'FINANCE.STATE.INVALID',
]);

const REFUSED_CODES: ReadonlySet<string> = new Set([
  'FINANCE.CURRENCY.MISMATCH',
  'FINANCE.AMOUNT.NOT_REPRESENTABLE',
  'FINANCE.SCOPE.MISMATCH',
  'FINANCE.PROVENANCE.REQUIRED',
  'FINANCE.POLICY.REQUIRED',
  'FINANCE.COHORT.REQUIRED',
  'FINANCE.EXPORT.TOO_LARGE',
  'FINANCE.APPROVAL.SAME_ACTOR',
  'FINANCE.APPROVAL.LIMIT_EXCEEDED',
  'AID.REVIEWER.CONFLICT',
]);

const NOT_FOUND_CODES: ReadonlySet<string> = new Set(['FINANCE.RESOURCE.NOT_FOUND']);

export const LOCAL_FAILURE_CODES = Object.freeze({
  offline: 'CLIENT.OFFLINE',
  noResponse: 'CLIENT.NO_RESPONSE',
  unreadable: 'CLIENT.RESPONSE_UNREADABLE',
  unknown: 'CLIENT.UNKNOWN',
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function headerValue(headers: unknown, name: string): string | null {
  if (!isRecord(headers)) return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === 'function') {
    const value: unknown = (getter as (key: string) => unknown).call(headers, name);
    if (typeof value === 'string' && value) return value;
  }
  for (const key of Object.keys(headers)) {
    const value = headers[key];
    if (key.toLowerCase() === name.toLowerCase() && typeof value === 'string' && value) {
      return value;
    }
  }
  return null;
}

function readRequestId(error: Record<string, unknown>): string | null {
  const response = isRecord(error.response) ? error.response : null;
  const config = isRecord(error.config) ? error.config : null;
  return (
    headerValue(response?.headers, 'x-request-id') ??
    headerValue(config?.headers, 'x-request-id')
  );
}

function readEnvelope(data: unknown): { code: string | null; details: Record<string, unknown> | null } {
  if (!isRecord(data)) return { code: null, details: null };
  const envelope = isRecord(data.error) ? data.error : data;
  return {
    code: typeof envelope.code === 'string' ? envelope.code : null,
    details: isRecord(envelope.details) ? envelope.details : null,
  };
}

function kindFor(code: string | null, status: number): FinanceAdjustmentsFailureKind {
  if (code && DENIED_CODES.has(code)) return 'denied';
  if (code && CONFLICT_CODES.has(code)) return 'conflict';
  if (code && REFUSED_CODES.has(code)) return 'refused';
  if (code && NOT_FOUND_CODES.has(code)) return 'not_found';
  if (code && code.startsWith('VALIDATION.')) return 'validation';
  // No known code: fail closed on an authorization status, otherwise report.
  if (status === 401 || status === 403) return 'denied';
  if (status === 429) return 'rate_limited';
  if (status === 400) return 'validation';
  return 'error';
}

/**
 * Turn anything a wrapper can throw into one failure the screens render.
 * `effectful` marks a mutation: with no response, or with a 408 or 5xx response, its
 * outcome is unknown, so it is reported as indeterminate and never as success
 * or as "not sent".
 */
export function classifyFinanceAdjustmentsError(
  error: unknown,
  options: { effectful: boolean },
): FinanceAdjustmentsFailure {
  if (error instanceof FinanceAdjustmentsWireError) {
    return {
      kind: options.effectful ? 'indeterminate' : 'error',
      code: LOCAL_FAILURE_CODES.unreadable,
      requestId: null,
      details: null,
    };
  }
  if (!isRecord(error)) {
    return { kind: 'error', code: LOCAL_FAILURE_CODES.unknown, requestId: null, details: null };
  }
  const requestId = readRequestId(error);
  const response = isRecord(error.response) ? error.response : null;
  if (!response) {
    return {
      kind: options.effectful ? 'indeterminate' : 'error',
      code: LOCAL_FAILURE_CODES.noResponse,
      requestId,
      details: null,
    };
  }
  const status = typeof response.status === 'number' ? response.status : 0;
  const { code, details } = readEnvelope(response.data);
  // A 408 or a 5xx to a mutation (for example a gateway 502/504) does not say
  // whether the server applied it, so it is indeterminate like a lost response.
  const indeterminate = options.effectful && (status === 408 || status >= 500);
  return {
    kind: indeterminate ? 'indeterminate' : kindFor(code, status),
    code: code ?? LOCAL_FAILURE_CODES.unknown,
    requestId,
    details,
  };
}

/** The failure reported when the browser is offline: nothing was sent. */
export function offlineFailure(): FinanceAdjustmentsFailure {
  return { kind: 'offline', code: LOCAL_FAILURE_CODES.offline, requestId: null, details: null };
}
