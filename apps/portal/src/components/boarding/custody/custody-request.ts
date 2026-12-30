/**
 * Request helpers shared by the boarding custody screens (dashboard,
 * placement, occupancy, roll call).
 *
 * Intents (FR-012): every effectful mutation carries a body `intent_id` and an
 * `Idempotency-Key` header, both created once per user attempt and reused
 * unchanged only when the identical attempt is retried after a lost response.
 * A changed payload is a new attempt and gets a new pair.
 *
 * Errors: discriminated by the stable `code` of the error envelope
 * (`{ error: { code } }`, or a flat `{ code }`), never by HTTP status. Domain
 * codes may arrive flat (`BED_TAKEN`) or dotted (`BOARDING.ROLL_CALL.STALE_ROSTER`);
 * `codeIs` matches on the final segment so both forms work.
 */
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export interface CustodyIntent {
  intentId: string;
  idempotencyKey: string;
}

export function newCustodyIntent(): CustodyIntent {
  return { intentId: crypto.randomUUID(), idempotencyKey: crypto.randomUUID() };
}

export function intentHeaders(intent: CustodyIntent): { headers: Record<string, string> } {
  return { headers: { 'Idempotency-Key': intent.idempotencyKey } };
}

type ErrorLike = { response?: { status?: number; data?: unknown } };

/** Stable code from `{ code }` or the canonical `{ error: { code } }` envelope. */
export function custodyErrorCode(error: unknown): string | null {
  const body = (error as ErrorLike | null)?.response?.data;
  if (typeof body !== 'object' || body === null) return null;
  const nested = (body as { error?: { code?: unknown } }).error?.code;
  if (typeof nested === 'string') return nested;
  const top = (body as { code?: unknown }).code;
  return typeof top === 'string' ? top : null;
}

/** Structured details of a domain refusal (e.g. STALE_ROSTER versions). */
export function custodyErrorDetails(error: unknown): Record<string, unknown> | null {
  const body = (error as ErrorLike | null)?.response?.data;
  if (typeof body !== 'object' || body === null) return null;
  const details = (body as { error?: { details?: unknown } }).error?.details;
  return typeof details === 'object' && details !== null ? (details as Record<string, unknown>) : null;
}

/** True when `code` is `token` itself or a dotted code ending in `.token`. */
export function codeIs(code: string | null, token: string): boolean {
  if (!code) return false;
  return code === token || code.endsWith(`.${token}`);
}

export type CustodyErrorKind =
  | 'not_confirmed'
  | 'denied'
  | 'unavailable'
  | 'refused';

// OPERATION.NOT_PERMITTED: the registered RolesGuard role refusal (BP-ERROR-CONTRACT-001).
const DENIED = [
  'FORBIDDEN',
  'OPERATION.NOT_PERMITTED',
  'NOT_FOUND',
  'UNAUTHORIZED',
  'BOARDING_CAPABILITY_REQUIRED',
];
const UNAVAILABLE = [
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
];
const NOT_CONFIRMED = [
  'INTERNAL_SERVER_ERROR',
  'SERVICE_UNAVAILABLE',
  'GATEWAY_TIMEOUT',
  'BAD_GATEWAY',
  'IDEMPOTENCY_STORAGE_UNAVAILABLE',
  'IDEMPOTENCY_COMPLETION_FAILED',
  'IDEMPOTENCY_OUTCOME_INDETERMINATE',
  // A bare transport CONFLICT means "the same key is still in progress".
  'CONFLICT',
];

/**
 * Classify a failed request. No response, or a response without a code, is
 * "not confirmed": nothing in it proves the effect did not happen.
 */
export function classifyCustodyError(error: unknown): { kind: CustodyErrorKind; code: string | null } {
  const response = (error as ErrorLike | null)?.response;
  const code = custodyErrorCode(error);
  if (!response || code === null) return { kind: 'not_confirmed', code };
  if (NOT_CONFIRMED.includes(code)) return { kind: 'not_confirmed', code };
  if (DENIED.includes(code)) return { kind: 'denied', code };
  if (UNAVAILABLE.includes(code)) return { kind: 'unavailable', code };
  // INV-VERIFY-191: a 408 or a 5xx with an unregistered code may have landed.
  if (isSaveOutcomeUnknown(error)) return { kind: 'not_confirmed', code };
  return { kind: 'refused', code };
}

/** Read-side classification: denied and unavailable get their own states. */
export function readErrorKind(error: unknown): 'denied' | 'unavailable' | 'error' {
  if (!error) return 'error';
  const { kind } = classifyCustodyError(error);
  return kind === 'denied' || kind === 'unavailable' ? kind : 'error';
}

export interface CustodyPage<T> {
  rows: T[];
  nextCursor: string | null;
  total: number | null;
}

/**
 * The shared transport unwraps `{ success, data, meta }` into
 * `response.data` (the bare row array) and `response.meta` (cursor). Tolerate a
 * still-wrapped body as well.
 */
export function readCustodyPage<T>(response: { data?: unknown; meta?: unknown }): CustodyPage<T> {
  let rows: unknown = response.data;
  let meta: unknown = response.meta;
  if (!Array.isArray(rows) && typeof rows === 'object' && rows !== null && 'data' in rows) {
    meta = (rows as { meta?: unknown }).meta ?? meta;
    rows = (rows as { data?: unknown }).data;
  }
  const record = (typeof meta === 'object' && meta !== null ? meta : {}) as {
    nextCursor?: unknown;
    total?: unknown;
  };
  return {
    rows: Array.isArray(rows) ? (rows as T[]) : [],
    nextCursor: typeof record.nextCursor === 'string' ? record.nextCursor : null,
    total: typeof record.total === 'number' ? record.total : null,
  };
}

/** Lists in this feature are bounded at 100 rows per page. */
export const CUSTODY_PAGE_LIMIT = 100;

/** The device reports no network: online-only actions must not start. */
export function isDeviceOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
