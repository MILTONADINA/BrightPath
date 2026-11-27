/**
 * FR-006 shared request helpers for the library staff screens (feature 23).
 *
 * - Every mutation carries one client-generated intent id: in the body as
 *   `intent_id` where the backend DTO declares it, and always as the
 *   `Idempotency-Key` header (cross-spec API convention 1), so a retry of the
 *   same attempt is answered once by the server.
 * - Failures are discriminated by the error envelope `code`
 *   (`{ error: { code, message } }`, http-exception.filter.ts), with the HTTP
 *   status used only when no code is present.
 * - The release gate answers `404 LIBRARY_NOT_RELEASED` before any domain read
 *   (library-release-gate.guard.ts); the screens show that as denied, never as
 *   "not found" or "empty".
 */

export type LibraryFailureKind =
  | 'denied'
  | 'offline'
  | 'unknown_outcome'
  | 'conflict'
  | 'stale'
  | 'not_found'
  | 'invalid'
  | 'rejected'
  | 'error';

export interface LibraryFailure {
  kind: LibraryFailureKind;
  code: string | null;
  requestId: string | null;
}

/** Release-gate and release-authority denials (FR-005, cross-spec item 3). */
const RELEASE_DENIAL_CODES = new Set([
  'LIBRARY_NOT_RELEASED',
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

const DENIED_CODES = new Set([
  'FORBIDDEN',
  'UNAUTHORIZED',
  'LIBRARY_CAPABILITY_REQUIRED',
  'LIBRARY_APPEAL_SAME_ASSESSOR',
]);

const STALE_CODES = new Set(['STALE_VERSION']);

const CONFLICT_CODES = new Set([
  'CONFLICT',
  'LIBRARY_APPEAL_ALREADY_FILED',
  'LIBRARY_APPEAL_NOT_OPEN',
  'LIBRARY_FINE_NOT_PENDING',
  'LIBRARY_FINE_POLICY_CONFLICT',
  'LIBRARY_RESERVATION_POLICY_CONFLICT',
]);

interface ErrorLike {
  response?: {
    status?: number;
    data?: unknown;
    headers?: Record<string, unknown>;
  };
}

function readCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const record = data as Record<string, unknown>;
  const nested = record.error;
  if (typeof nested === 'object' && nested !== null) {
    const code = (nested as Record<string, unknown>).code;
    if (typeof code === 'string' && code) return code;
  }
  return typeof record.code === 'string' && record.code ? record.code : null;
}

function statusFallback(status: number | undefined): LibraryFailureKind {
  if (status === 401 || status === 403) return 'denied';
  if (status === 409) return 'conflict';
  if (status === 404 || status === 410) return 'not_found';
  if (status === 400) return 'invalid';
  if (status === 422) return 'rejected';
  return 'error';
}

function kindForCode(code: string): LibraryFailureKind | null {
  if (RELEASE_DENIAL_CODES.has(code) || DENIED_CODES.has(code)) return 'denied';
  if (STALE_CODES.has(code)) return 'stale';
  if (CONFLICT_CODES.has(code)) return 'conflict';
  if (code === 'NOT_FOUND' || code === 'LIBRARY_RESERVATION_STALE') {
    return 'not_found';
  }
  if (code === 'BAD_REQUEST' || code === 'VALIDATION.FAILED') return 'invalid';
  if (code.startsWith('LIBRARY_') || code === 'LICENCE_MISMATCH') {
    return 'rejected';
  }
  return null;
}

/**
 * Maps a failed read or write to a state a screen can name. A request that left
 * the browser with no answer while online is `unknown_outcome`: the screen says
 * so and a retry reuses the same intent id.
 */
export function classifyLibraryError(
  error: unknown,
  online: boolean,
): LibraryFailure {
  const response = (error as ErrorLike | null)?.response;
  const header = response?.headers?.['x-request-id'];
  const requestId = typeof header === 'string' ? header : null;
  if (!response) {
    return {
      kind: online ? 'unknown_outcome' : 'offline',
      code: null,
      requestId: null,
    };
  }
  const code = readCode(response.data);
  const byCode = code ? kindForCode(code) : null;
  return {
    kind: byCode ?? statusFallback(response.status),
    code,
    requestId,
  };
}

/** The API may answer the bare body or one `{ success, data }` envelope. */
export function unwrapLibraryBody(body: unknown): unknown {
  if (
    typeof body === 'object' &&
    body !== null &&
    'success' in body &&
    'data' in body
  ) {
    return (body as { data: unknown }).data;
  }
  return body;
}

export interface LibraryPage<T> {
  rows: T[];
  nextCursor: string | null;
  total: number;
}

/** Decodes a FR-002 cursor page `{ data, meta: { nextCursor, total } }`. */
export function decodeLibraryPage<T>(
  body: unknown,
  mapRow: (row: Record<string, unknown>) => T,
): LibraryPage<T> {
  const page = unwrapLibraryBody(body);
  if (
    typeof page !== 'object' ||
    page === null ||
    !Array.isArray((page as { data?: unknown }).data)
  ) {
    throw new Error('Unexpected library list response');
  }
  const { data, meta } = page as {
    data: unknown[];
    meta?: { nextCursor?: unknown; total?: unknown };
  };
  const rows = data.map((row) =>
    mapRow((row ?? {}) as Record<string, unknown>),
  );
  return {
    rows,
    nextCursor: typeof meta?.nextCursor === 'string' ? meta.nextCursor : null,
    total: typeof meta?.total === 'number' ? meta.total : rows.length,
  };
}

/** Reads a mutation response body as one record, refusing anything else. */
export function decodeLibraryRecord(body: unknown): Record<string, unknown> {
  const record = unwrapLibraryBody(body);
  if (typeof record !== 'object' || record === null || Array.isArray(record)) {
    throw new Error('Unexpected library response');
  }
  return record as Record<string, unknown>;
}

export function textOrNull(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null;
}

export function newLibraryIntentId(): string {
  return globalThis.crypto.randomUUID();
}

/** Axios request config that binds the header to the body intent id. */
export function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

/**
 * Formats a calendar date (`YYYY-MM-DD` or an ISO instant) in the reader's
 * locale without shifting the day: the date part is read as a UTC calendar day.
 */
export function formatLibraryDate(
  value: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' },
): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const day = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  return new Intl.DateTimeFormat(undefined, { ...options, timeZone: 'UTC' }).format(day);
}

/** Formats an instant in the reader's locale and time zone. */
export function formatLibraryInstant(value: string): string {
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(instant);
}
