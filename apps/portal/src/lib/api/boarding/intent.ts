/**
 * Boarding mutation intents and error discrimination (FR-012, INV-CONC-001,
 * INV-CONC-002, INV-CONC-008).
 *
 * Every boarding mutation carries one `intent_id` (body) and one
 * `Idempotency-Key` (header). Both are created once per user attempt and are
 * reused unchanged when the same attempt is retried after a lost response, so
 * the server collapses the retry onto the original effect. A new attempt (new
 * inputs after a definitive answer) gets a new pair.
 *
 * Errors are discriminated by the stable `code` in the error body, never by
 * HTTP status. A request that got no answer, or an answer that does not say
 * whether the effect happened, is "not confirmed": the caller keeps the intent
 * and offers a same-intent retry. Nothing is queued for later.
 */

export interface MutationIntent {
  /** Body `intent_id`: the domain replay key. */
  intentId: string;
  /** `Idempotency-Key` header: the transport replay key. */
  idempotencyKey: string;
}

/** A fresh intent pair for one user attempt. */
export function newIntent(): MutationIntent {
  return { intentId: crypto.randomUUID(), idempotencyKey: crypto.randomUUID() };
}

/** Request config carrying the attempt's Idempotency-Key header. */
export function intentConfig(intent: MutationIntent): { headers: Record<string, string> } {
  return { headers: { 'Idempotency-Key': intent.idempotencyKey } };
}

/** Unwrap the shared `{ data }` envelope when the backend returns one. */
export function unwrapData<T>(raw: unknown): T {
  if (typeof raw === 'object' && raw !== null && 'data' in raw) {
    const keys = Object.keys(raw as Record<string, unknown>);
    // A bare `{ data }` or `{ data, meta }` is the envelope; a domain row that
    // merely has a `data` column would carry other keys too.
    if (keys.every((key) => key === 'data' || key === 'meta' || key === 'success')) {
      return (raw as { data: T }).data;
    }
  }
  return raw as T;
}

/** One page of a keyset-paginated boarding list. */
export interface BoardingPage<T> {
  rows: T[];
  nextCursor: string | null;
}

/** Read a page from `{ data, meta: { nextCursor } }`, a nested envelope or a bare array. */
export function toBoardingPage<T>(raw: unknown): BoardingPage<T> {
  let body: unknown = raw;
  for (let depth = 0; depth < 2; depth += 1) {
    if (Array.isArray(body)) return { rows: body as T[], nextCursor: null };
    if (typeof body !== 'object' || body === null) break;
    const record = body as { data?: unknown; meta?: { nextCursor?: unknown } };
    if (Array.isArray(record.data)) {
      const next = record.meta?.nextCursor;
      return { rows: record.data as T[], nextCursor: typeof next === 'string' ? next : null };
    }
    body = record.data;
  }
  return { rows: [], nextCursor: null };
}

/** Boarding lists are bounded: at most 100 rows per page. */
export const BOARDING_PAGE_LIMIT = 100;

export function boundedLimit(limit?: number): number {
  if (limit === undefined || !Number.isFinite(limit)) return BOARDING_PAGE_LIMIT;
  return Math.min(Math.max(Math.trunc(limit), 1), BOARDING_PAGE_LIMIT);
}

type ErrorLike = {
  response?: { status?: number; data?: unknown };
  code?: unknown;
};

/** Stable code from `{ code }` or the canonical `{ error: { code } }` envelope. */
export function boardingErrorCode(error: unknown): string | null {
  const body = (error as ErrorLike | null)?.response?.data;
  if (typeof body !== 'object' || body === null) return null;
  const top = (body as { code?: unknown }).code;
  if (typeof top === 'string') return top;
  const nested = (body as { error?: { code?: unknown } }).error?.code;
  return typeof nested === 'string' ? nested : null;
}

export type BoardingErrorKind =
  /** No answer, or an answer that does not say whether the effect happened. */
  | 'not_confirmed'
  /** The server holds an unrecorded outcome for this key: confirm, then start again. */
  | 'indeterminate'
  /** Caller lacks access, or the record is outside scope / unknown. One state. */
  | 'denied'
  /** The release profile does not admit the operation. */
  | 'unavailable'
  /** A definitive domain refusal with a code (CUSTODY_CHANGED, STALE_VERSION, ...). */
  | 'refused';

export interface BoardingErrorOutcome {
  kind: BoardingErrorKind;
  code: string | null;
}

// OPERATION.NOT_PERMITTED: the registered RolesGuard role refusal (BP-ERROR-CONTRACT-001).
const DENIED_CODES = new Set(['FORBIDDEN', 'OPERATION.NOT_PERMITTED', 'NOT_FOUND', 'UNAUTHORIZED']);
const UNAVAILABLE_CODES = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
]);
/** Server-side answers that do not settle whether the effect happened. */
const NOT_CONFIRMED_CODES = new Set([
  'IDEMPOTENCY_STORAGE_UNAVAILABLE',
  'IDEMPOTENCY_COMPLETION_FAILED',
  'INTERNAL_SERVER_ERROR',
  'SERVICE_UNAVAILABLE',
  'GATEWAY_TIMEOUT',
]);

/**
 * Classify a failed boarding request. Codes decide; a missing response (lost
 * answer, timeout, connection drop) is always "not confirmed". A response with
 * no recognisable code is treated as not confirmed rather than as a refusal,
 * because nothing in it proves the effect did not happen.
 */
export function classifyBoardingError(error: unknown): BoardingErrorOutcome {
  const response = (error as ErrorLike | null)?.response;
  const code = boardingErrorCode(error);
  if (!response) return { kind: 'not_confirmed', code: null };
  if (code === null) return { kind: 'not_confirmed', code: null };
  if (code === 'IDEMPOTENCY_OUTCOME_INDETERMINATE') return { kind: 'indeterminate', code };
  if (NOT_CONFIRMED_CODES.has(code)) return { kind: 'not_confirmed', code };
  // A generic CONFLICT from the transport means "same key still in progress".
  if (code === 'CONFLICT') return { kind: 'not_confirmed', code };
  if (DENIED_CODES.has(code)) return { kind: 'denied', code };
  if (UNAVAILABLE_CODES.has(code)) return { kind: 'unavailable', code };
  return { kind: 'refused', code };
}

/** True when a read failed because the caller may not see it (or it does not exist). */
export function isDeniedRead(error: unknown): boolean {
  return classifyBoardingError(error).kind === 'denied';
}

/** True when a read failed because the operation is not enabled in this release. */
export function isUnavailableRead(error: unknown): boolean {
  return classifyBoardingError(error).kind === 'unavailable';
}
