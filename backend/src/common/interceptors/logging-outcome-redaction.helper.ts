/**
 * Feature 40 FR-014 (BP-UX-OUTCOME-OBSERVATION-001): outcome signals in the
 * HTTP log are typed and redacted.
 *
 * - A request log line carries a SERVER outcome (`REQUEST_ACCEPTED`,
 *   `REQUEST_REJECTED`, `REQUEST_FAILED`, `OUTCOME_UNKNOWN`), never a claim of
 *   user success: an HTTP 2xx proves only that this server accepted this
 *   request. User-success claims come from deployed-journey synthetics, the
 *   approved outcome signals and the observation window, for their own
 *   environment only (`evidence_scope`).
 * - Error text is redacted before it is logged: emails, phone numbers, long
 *   digit runs, UUIDs, bearer/JWT-like tokens, URLs and quoted values are
 *   replaced, so field values and draft contents never reach logs (Feature 40
 *   Observability: "Logs/traces: redacted; no field values or draft contents").
 *
 * Pure; no I/O. The LoggingInterceptor is the only caller.
 */

export const UX_SERVER_OUTCOMES = [
  'REQUEST_ACCEPTED',
  'REQUEST_REJECTED',
  'REQUEST_FAILED',
  'OUTCOME_UNKNOWN',
] as const;
export type UxServerOutcome = (typeof UX_SERVER_OUTCOMES)[number];

/** What a single request log line can ever support as evidence. */
export const UX_LOG_EVIDENCE_SCOPE = 'server_request_only' as const;

/**
 * Codes whose effect may or may not have happened (ambiguous provider result);
 * they are counted as `ux_error_unknown_outcome_total`, never as a failure the
 * user may simply repeat.
 */
const UNKNOWN_OUTCOME_CODES = new Set<string>([
  'UX.OUTCOME.RECONCILE_REQUIRED',
  'PAYMENT.GATEWAY_ERROR',
  'NOTIFICATION.DELIVERY_FAILED',
]);

/** Approved, value-free outcome signal names (Feature 40 Observability). */
export const UX_OUTCOME_SIGNALS: Readonly<Record<string, string>> =
  Object.freeze({
    'UX.OUTCOME.RECONCILE_REQUIRED': 'ux_error_unknown_outcome_total',
    'PAYMENT.GATEWAY_ERROR': 'ux_error_unknown_outcome_total',
    'NOTIFICATION.DELIVERY_FAILED': 'ux_error_unknown_outcome_total',
    'UX.CONFIRMATION.STALE': 'ux_confirmation_stale_denied_total',
  });

export function classifyServerOutcome(
  statusCode: number,
  code?: string | null,
): UxServerOutcome {
  if (code && UNKNOWN_OUTCOME_CODES.has(code)) return 'OUTCOME_UNKNOWN';
  if (!Number.isInteger(statusCode) || statusCode >= 500 || statusCode < 100) {
    return 'REQUEST_FAILED';
  }
  if (statusCode >= 400) return 'REQUEST_REJECTED';
  return 'REQUEST_ACCEPTED';
}

const CODE_SHAPE = /^[A-Z][A-Z0-9_]*(?:\.[A-Z0-9_]+)*$/;

/**
 * The typed error code carried by a thrown error (DomainException `.code`,
 * or a structured HttpException body `{ code }`). Anything that is not a
 * code-shaped identifier is dropped rather than logged.
 */
export function errorCodeOf(err: unknown): string | null {
  if (!err || typeof err !== 'object') return null;
  const e = err as {
    code?: unknown;
    getResponse?: unknown;
    response?: unknown;
  };
  const candidates: unknown[] = [e.code];
  let body: unknown = e.response;
  if (typeof e.getResponse === 'function') {
    try {
      body = (e.getResponse as () => unknown).call(err);
    } catch {
      body = undefined;
    }
  }
  if (body && typeof body === 'object') {
    candidates.push((body as { code?: unknown }).code);
  }
  for (const c of candidates) {
    if (typeof c === 'string' && c.length <= 80 && CODE_SHAPE.test(c)) return c;
  }
  return null;
}

export const UX_LOG_MESSAGE_MAX = 200;
const REDACTED = '[redacted]';

const REDACTIONS: ReadonlyArray<RegExp> = [
  // Bearer / JWT-like tokens (three base64url segments).
  /\bBearer\s+[^\s]+/gi,
  /\beyJ[\w-]*\.[\w-]+(?:\.[\w-]+)?/g,
  // URLs (may carry signed query strings).
  /\bhttps?:\/\/[^\s\x27\x22]+/gi,
  // Email addresses.
  /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g,
  // UUIDs.
  /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
  // Quoted values ('x', "x", `x`).
  /([\x27\x22\x60])(?:(?!\1).){1,500}\1/g,
  // Phone numbers and other long digit runs (4+ digits, optional separators).
  /\+?\d(?:[\d\s().-]{2,}\d)/g,
];

/**
 * Redact values from a free-text error message. Bounded output; non-strings
 * become null so an object is never serialized into the log.
 */
export function redactLogMessage(message: unknown): string | null {
  if (typeof message !== 'string') return null;
  let out = message.slice(0, 2_000);
  for (const pattern of REDACTIONS) out = out.replace(pattern, REDACTED);
  out = out.replace(/\s+/g, ' ').trim();
  return out.length > UX_LOG_MESSAGE_MAX
    ? `${out.slice(0, UX_LOG_MESSAGE_MAX - 1)}…`
    : out;
}

export interface UxOutcomeSignal {
  outcome: UxServerOutcome;
  evidence_scope: typeof UX_LOG_EVIDENCE_SCOPE;
  errorCode?: string;
  signal?: string;
}

/** The value-free outcome fields a request log line carries. */
export function outcomeSignal(
  statusCode: number,
  err?: unknown,
): UxOutcomeSignal {
  const code = err === undefined ? null : errorCodeOf(err);
  const signal = code ? UX_OUTCOME_SIGNALS[code] : undefined;
  return {
    outcome: classifyServerOutcome(statusCode, code),
    evidence_scope: UX_LOG_EVIDENCE_SCOPE,
    ...(code ? { errorCode: code } : {}),
    ...(signal ? { signal } : {}),
  };
}
