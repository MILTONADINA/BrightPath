/**
 * Feature 25 (BP-ERROR-CONTRACT-001; US-25.1, FR-001, FR-003, FR-005) - the
 * TypeScript consumer of the registry-stamped error envelope.
 *
 * Source of truth: backend/src/common/errors/error-contract.registry.ts, stamped
 * on every failure by backend/src/common/filters/error-envelope.helper.ts and
 * published as NativeOfflineJourneysErrorEnvelopeDto
 * (backend/src/sync/dto/native-offline-journeys.dto.ts). The generated OpenAPI
 * projection SUPERSEDES the vocabularies below at batch regeneration: when the
 * pinned generator emits these enums into packages/shared, this file imports
 * them instead of declaring them.
 *
 * This is NOT a second registry (FR-001). It keeps no code -> binding table:
 * the binding (`client_transition`, `retryability`, `reconciliation`,
 * `retryable`) is read from the server envelope, and only the closed
 * vocabularies are mirrored so a value outside them is detected. It matches
 * the Dart decoder (apps/flutter/lib/core/api/error_envelope_contract.dart)
 * case for case. Unknown codes, unknown envelope versions, proxy HTML, captive
 * portals, empty, malformed or oversized bodies, timeouts and lost responses
 * all become typed unavailable/indeterminate outcomes that keep their safe
 * typed details (FR-005); none is ever reduced to a message.
 */

/** Envelope major this client understands (registry ERROR_ENVELOPE_VERSION). */
export const SUPPORTED_ERROR_ENVELOPE_VERSION = 1;
/** Bodies larger than this are never parsed for an envelope (Dart parity). */
export const MAX_ERROR_BODY_BYTES = 64 * 1024;

/** Mirror of ERROR_RETRYABILITY (closed vocabulary, registry order). */
export const ERROR_RETRYABILITY = [
  'never',
  'after_user_action',
  'after_retry_after',
  'with_backoff',
  'reconcile_first',
] as const;
export type ErrorRetryability = (typeof ERROR_RETRYABILITY)[number];

/** Mirror of ERROR_RECONCILIATION (closed vocabulary, registry order). */
export const ERROR_RECONCILIATION = [
  'none',
  'replay_same_intent',
  'read_status_by_intent',
  'resolve_conflict',
] as const;
export type ErrorReconciliation = (typeof ERROR_RECONCILIATION)[number];

/** Mirror of ERROR_CLIENT_TRANSITIONS (closed vocabulary, registry order). */
export const ERROR_CLIENT_TRANSITIONS = [
  'show_field_errors',
  'sign_in_again',
  'access_removed',
  'not_available_for_school',
  'update_app',
  'provider_wait_and_check_status',
  'review_conflict',
  'retry_later',
  'check_result',
  'unavailable',
] as const;
export type ErrorClientTransition = (typeof ERROR_CLIENT_TRANSITIONS)[number];

/** Outcome kinds; identical to the Dart ErrorOutcomeKind enum. */
export const ERROR_OUTCOME_KINDS = [
  'registered',
  'unknownCode',
  'unsupportedEnvelopeVersion',
  'nonJson',
  'malformed',
  'oversized',
  'timeout',
  'lostResponse',
] as const;
export type ErrorOutcomeKind = (typeof ERROR_OUTCOME_KINDS)[number];

/** Wire shape of NativeOfflineJourneysErrorBodyDto (as received; untrusted). */
export interface ErrorEnvelopeBody {
  code: string;
  message: string;
  message_key: string;
  correlation_id: string;
  envelope_version: number;
  retryable: boolean;
  retryability: ErrorRetryability;
  reconciliation: ErrorReconciliation;
  client_transition: ErrorClientTransition;
  details?: Record<string, unknown>;
  errors?: Record<string, string[]>;
}

/** Wire shape of NativeOfflineJourneysErrorEnvelopeDto. */
export interface ErrorEnvelope {
  success: false;
  data: null;
  error: ErrorEnvelopeBody;
  meta: { timestamp: string; path: string; method: string };
}

/** The typed outcome every HTTP failure decodes to. */
export interface ErrorOutcome {
  readonly kind: ErrorOutcomeKind;
  readonly transition: ErrorClientTransition;
  readonly status: number | null;
  readonly code: string | null;
  readonly correlationId: string | null;
  readonly messageKey: string | null;
  readonly retryable: boolean;
  /** Registry binding; null when no registered entry vouches for it. */
  readonly retryability: ErrorRetryability | null;
  readonly reconciliation: ErrorReconciliation | null;
  /** Safe typed details retained for recovery (never reduced to a message). */
  readonly details: Readonly<Record<string, unknown>>;
  /** No decoded failure ever authorizes deleting a queued intent. */
  readonly authorizesIntentDeletion: false;
  /** A summary safe to persist or log (no URL, no body, no token). */
  readonly safeSummary: string;
}

/** Same shape the backend accepts (error-contract.redaction CORRELATION_ID). */
const CORRELATION_ID = /^[A-Za-z0-9-]{8,64}$/;
const JSON_CONTENT_TYPE = /application\/([\w.+-]+\+)?json/i;
const EMPTY_DETAILS: Readonly<Record<string, unknown>> = Object.freeze({});

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function inVocabulary<T extends string>(
  vocabulary: readonly T[],
  value: unknown,
): T | null {
  return typeof value === 'string' && (vocabulary as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

interface OutcomeInit {
  kind: ErrorOutcomeKind;
  transition: ErrorClientTransition;
  status?: number | null;
  code?: string | null;
  correlationId?: string | null;
  messageKey?: string | null;
  retryable?: boolean;
  retryability?: ErrorRetryability | null;
  reconciliation?: ErrorReconciliation | null;
  details?: Readonly<Record<string, unknown>>;
}

function outcome(init: OutcomeInit): ErrorOutcome {
  const code = init.code ?? null;
  const correlationId = init.correlationId ?? null;
  return Object.freeze({
    kind: init.kind,
    transition: init.transition,
    status: init.status ?? null,
    code,
    correlationId,
    messageKey: init.messageKey ?? null,
    retryable: init.retryable ?? false,
    retryability: init.retryability ?? null,
    reconciliation: init.reconciliation ?? null,
    details: init.details ?? EMPTY_DETAILS,
    authorizesIntentDeletion: false as const,
    safeSummary:
      `error:${init.kind}${code === null ? '' : `:${code}`}` +
      `${correlationId === null ? '' : ` ref:${correlationId}`}`,
  });
}

export interface DecodeErrorResponseInput {
  status: number | null | undefined;
  contentType: string | null | undefined;
  body: unknown;
}

/**
 * Decode one HTTP failure answer. Order and outcomes mirror Dart
 * `decodeErrorResponse`: oversized string -> non-JSON / unparsed body ->
 * missing envelope -> unsupported version -> unknown code/transition ->
 * registered.
 */
export function decodeErrorResponse(input: DecodeErrorResponseInput): ErrorOutcome {
  const status = typeof input.status === 'number' ? input.status : null;
  const { body } = input;
  const typed = (kind: ErrorOutcomeKind): ErrorOutcome =>
    outcome({ kind, transition: 'unavailable', status });

  if (typeof body === 'string' && body.length > MAX_ERROR_BODY_BYTES) {
    return typed('oversized');
  }
  const isJson = JSON_CONTENT_TYPE.test(input.contentType ?? '');
  if (!isJson || typeof body === 'string') {
    // Proxy HTML, captive portal, plain text, empty body, or a body the
    // transport could not parse as JSON.
    return typed(isJson ? 'malformed' : 'nonJson');
  }
  if (!isPlainObject(body) || !isPlainObject(body.error)) {
    return typed('malformed');
  }

  const error = body.error;
  const code = typeof error.code === 'string' ? error.code : null;
  const correlationId =
    typeof error.correlation_id === 'string' && CORRELATION_ID.test(error.correlation_id)
      ? error.correlation_id
      : null;
  const details = isPlainObject(error.details)
    ? Object.freeze({ ...error.details })
    : EMPTY_DETAILS;
  const version = error.envelope_version;
  const transition = inVocabulary(ERROR_CLIENT_TRANSITIONS, error.client_transition);
  const withKind = (
    kind: ErrorOutcomeKind,
    t: ErrorClientTransition,
  ): ErrorOutcome => {
    const registered = kind === 'registered';
    return outcome({
      kind,
      transition: t,
      status,
      code,
      correlationId,
      messageKey: typeof error.message_key === 'string' ? error.message_key : null,
      // Only a registered binding is trusted to advise an automatic retry.
      retryable: registered && error.retryable === true,
      retryability: registered ? inVocabulary(ERROR_RETRYABILITY, error.retryability) : null,
      reconciliation: registered
        ? inVocabulary(ERROR_RECONCILIATION, error.reconciliation)
        : null,
      details,
    });
  };

  if (version !== undefined && version !== null && version !== SUPPORTED_ERROR_ENVELOPE_VERSION) {
    return withKind('unsupportedEnvelopeVersion', 'unavailable');
  }
  if (code === null || transition === null) {
    return withKind('unknownCode', 'unavailable');
  }
  return withKind('registered', transition);
}

/** Structural view of an Axios failure; no axios import is needed. */
export interface HttpFailureLike {
  code?: string;
  config?: { method?: string };
  response?: {
    status?: number;
    headers?: unknown;
    data?: unknown;
  };
}

const SAFE_METHODS: ReadonlySet<string> = new Set(['get', 'head', 'options']);
const TIMEOUT_CODES: ReadonlySet<string> = new Set(['ECONNABORTED', 'ETIMEDOUT']);
const OFFLINE_CODES: ReadonlySet<string> = new Set([
  'ERR_NETWORK',
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
]);

function contentTypeOf(headers: unknown): string | null {
  if (!headers || typeof headers !== 'object') return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === 'function') {
    const value: unknown = getter.call(headers, 'content-type');
    if (typeof value === 'string') return value;
  }
  const record = headers as Record<string, unknown>;
  const value = record['content-type'] ?? record['Content-Type'];
  return typeof value === 'string' ? value : null;
}

/**
 * Decode a transport failure (Dart `decodeDioFailure`). A browser timeout does
 * not say whether the request reached the server, so a timed-out effectful
 * request is a lost response: the effect may exist, and the only safe next
 * step is to check the result by intent, never to re-send with a new key
 * (FR-009). A timed-out safe read and an unreachable network are `timeout`.
 */
export function decodeHttpFailure(error: HttpFailureLike): ErrorOutcome {
  const response = error.response;
  if (!response) {
    const code = error.code ?? '';
    const method = (error.config?.method ?? 'get').toLowerCase();
    if (TIMEOUT_CODES.has(code) && !SAFE_METHODS.has(method)) {
      return outcome({
        kind: 'lostResponse',
        transition: 'check_result',
        // Failure Modes "Lost response": status read by intent, no new key.
        retryability: 'reconcile_first',
        reconciliation: 'read_status_by_intent',
      });
    }
    return outcome({
      kind: TIMEOUT_CODES.has(code) || OFFLINE_CODES.has(code) ? 'timeout' : 'malformed',
      transition: 'retry_later',
    });
  }
  return decodeErrorResponse({
    status: response.status,
    contentType: contentTypeOf(response.headers),
    body: response.data,
  });
}

/** True for an outcome whose effect may already exist on the server. */
export function isIndeterminateOutcome(o: ErrorOutcome): boolean {
  return (
    o.kind === 'lostResponse' ||
    o.transition === 'check_result' ||
    o.transition === 'provider_wait_and_check_status' ||
    o.retryability === 'reconcile_first'
  );
}

/** Safe validation field paths carried in `details.fields`, if any. */
export function safeFieldPaths(o: ErrorOutcome): readonly string[] {
  const fields = o.details.fields;
  if (Array.isArray(fields)) {
    return fields.filter((f): f is string => typeof f === 'string');
  }
  if (isPlainObject(fields)) return Object.keys(fields);
  return [];
}
