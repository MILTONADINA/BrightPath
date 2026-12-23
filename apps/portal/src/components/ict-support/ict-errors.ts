/**
 * Feature 20 (ICT support) error classification.
 *
 * FR-005 / cross-spec convention: clients discriminate by the envelope `code`,
 * never by HTTP status. A disabled or unadmitted operation renders the denied
 * state; it is never shown as an empty list or a generic failure.
 *
 * FR-006: a write that got no response at all is INDETERMINATE (the server may
 * have committed); so is a write answered by a 408 or a 5xx with no known
 * code (INV-VERIFY-191, `classifyIctWriteError`). The caller keeps the same intent id and offers an online
 * retry under it; nothing is queued, cached or replayed automatically.
 */
import { isSaveOutcomeUnknown } from '@/lib/domain-persistence/save-outcome';

export type IctErrorKind =
  | 'disabled'
  | 'denied'
  | 'not_found'
  | 'conflict'
  | 'duplicate'
  | 'stale_binding'
  | 'reviewer_required'
  | 'validation'
  | 'throttled'
  | 'offline'
  | 'no_response'
  | 'unconfirmed'
  | 'unknown';

export interface IctErrorInfo {
  kind: IctErrorKind;
  code: string | null;
  requestId: string | null;
  /** Field name to the server's message for that field (validation only). */
  fieldErrors: Record<string, string>;
  retryAfterSeconds: number | null;
}

/**
 * The registered disabled-operation responses (O-53-4, DC-5): today's blanket
 * `RELEASE_AUTHORITY_UNAVAILABLE` from ReleaseAdmissionGuard and the target
 * `RELEASE.OPERATION.DISABLED` / `RELEASE.AUTHORITY.UNAVAILABLE` codes.
 */
export const ICT_DISABLED_CODES: ReadonlySet<string> = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

const DENIED_CODES: ReadonlySet<string> = new Set([
  'FORBIDDEN',
  'AUTH.ROLE.INSUFFICIENT',
  'AUTH.TENANT.MISMATCH',
  'AUTH.IMPERSONATION.DENIED',
  'OPERATION.NOT_PERMITTED',
  'ICT.CAPABILITY.DENIED',
  'ICT.ACCESS.DENIED',
]);

const CODE_KIND: Readonly<Record<string, IctErrorKind>> = {
  // The integration configuration effect is switched off (O-20-1).
  'ICT.INTEGRATION.EFFECT_DISABLED': 'disabled',
  NOT_FOUND: 'not_found',
  'RESOURCE.NOT_FOUND': 'not_found',
  'ICT.RESOURCE.NOT_FOUND': 'not_found',
  CONFLICT: 'conflict',
  'ICT.VERSION.CONFLICT': 'conflict',
  'ICT.ASSIGNMENT.CONFLICT': 'conflict',
  'ICT.INTENT.CONFLICT': 'conflict',
  'ICT.ASSET_TAG.CONFLICT': 'duplicate',
  'ICT.INTEGRATION.STALE_BINDING': 'stale_binding',
  'ICT.INTEGRATION.REVIEWER_REQUIRED': 'reviewer_required',
  'VALIDATION.FAILED': 'validation',
  'VALIDATION.FIELD_REQUIRED': 'validation',
  BAD_REQUEST: 'validation',
  TOO_MANY_REQUESTS: 'throttled',
  'AUTH.RATE_LIMITED': 'throttled',
};

/** Field names this feature's forms know; server messages are matched to them. */
const KNOWN_FIELDS = [
  'title', 'description', 'category', 'priority', 'status', 'resolution_note',
  'asset_tag', 'type', 'location', 'custodian_id', 'to_custodian_id', 'reason', 'assignee_id',
  'provider_account_ref', 'environment', 'configuration_ref', 'reviewer_evidence_ref', 'service_id',
] as const;

interface ErrorEnvelope {
  error?: {
    code?: unknown;
    requestId?: unknown;
    request_id?: unknown;
    errors?: { validation?: unknown; fields?: unknown };
  };
}

interface TransportError {
  response?: { status?: number; data?: unknown; headers?: Record<string, unknown> };
}

function asString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

function headerValue(headers: Record<string, unknown> | undefined, name: string): string | null {
  if (!headers) return null;
  const getter = (headers as { get?: (n: string) => unknown }).get;
  if (typeof getter === 'function') return asString(getter.call(headers, name));
  return asString(headers[name]) ?? asString(headers[name.toLowerCase()]);
}

function fieldErrorsFrom(envelope: ErrorEnvelope): Record<string, string> {
  const raw = envelope.error?.errors;
  const messages = [raw?.validation, raw?.fields]
    .flatMap((list) => (Array.isArray(list) ? list : []))
    .filter((m): m is string => typeof m === 'string');
  const out: Record<string, string> = {};
  for (const message of messages) {
    const field = KNOWN_FIELDS.find((name) => message.startsWith(`${name} `) || message.startsWith(`${name}.`));
    if (field && !out[field]) out[field] = message;
  }
  return out;
}

/** Classify any thrown request error. Pure: reads only the error object and connectivity. */
export function classifyIctError(error: unknown, online: boolean = navigatorOnline()): IctErrorInfo {
  const transport = (typeof error === 'object' && error !== null ? error : {}) as TransportError;
  const response = transport.response;
  if (!response) {
    return {
      kind: online ? 'no_response' : 'offline',
      code: null,
      requestId: null,
      fieldErrors: {},
      retryAfterSeconds: null,
    };
  }
  const envelope = (typeof response.data === 'object' && response.data !== null
    ? response.data
    : {}) as ErrorEnvelope;
  const code = asString(envelope.error?.code);
  const requestId = asString(envelope.error?.requestId)
    ?? asString(envelope.error?.request_id)
    ?? headerValue(response.headers, 'x-request-id');
  const retryAfter = Number(headerValue(response.headers, 'retry-after'));
  let kind: IctErrorKind = 'unknown';
  if (code && ICT_DISABLED_CODES.has(code)) kind = 'disabled';
  else if (code && DENIED_CODES.has(code)) kind = 'denied';
  else if (code && CODE_KIND[code]) kind = CODE_KIND[code];
  return {
    kind,
    code,
    requestId,
    fieldErrors: kind === 'validation' ? fieldErrorsFrom(envelope) : {},
    retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
  };
}

/**
 * Classify a failed WRITE. No answer (even while offline: the request may have
 * left before the connection dropped) is `no_response`; a 408 or a 5xx that
 * carries no known code is `unconfirmed`. Both keep the intent for the retry.
 */
export function classifyIctWriteError(error: unknown): IctErrorInfo {
  const info = classifyIctError(error, true);
  if (info.kind !== 'unknown' || !isSaveOutcomeUnknown(error)) return info;
  return { ...info, kind: 'unconfirmed' };
}

/** Disabled operations and missing capability both render the denied view. */
export function isIctDeniedKind(kind: IctErrorKind): boolean {
  return kind === 'disabled' || kind === 'denied';
}

/** A write whose outcome is unknown must keep its intent id for the online retry. */
export function isIctIndeterminate(kind: IctErrorKind): boolean {
  return kind === 'no_response' || kind === 'unconfirmed';
}

function navigatorOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine !== false;
}

/** Plain, locale-neutral copy: what happened and what to do next. */
export const ICT_ERROR_COPY: Readonly<Record<IctErrorKind, string>> = {
  disabled: 'This part of the support desk is not available for your school yet.',
  denied: 'You do not have access to this. Ask your school administrator if you need it.',
  not_found: 'This record was not found. It may have been removed, or it is not available to you.',
  conflict: 'Someone else changed this record while you were working. Reload it, check the latest details, then try again.',
  duplicate: 'A device with this asset tag is already registered. Check the tag and try again.',
  stale_binding: 'Refused: the provider account or environment has changed since this was reviewed. Propose a new change for the current account.',
  reviewer_required: 'Refused: a reviewer other than the proposer must record evidence first.',
  validation: 'Some details need fixing. Check the highlighted fields.',
  throttled: 'Too many requests in a short time. Wait a moment, then try again.',
  offline: 'You are offline. Nothing was saved. Try again when you are back online.',
  no_response: 'We did not get a reply, so we cannot tell whether this was saved. Retry to send the same request again; it will not be saved twice.',
  unconfirmed: 'The server did not confirm whether this was saved. Retry to send the same request again; it will not be saved twice.',
  unknown: 'Something went wrong. Try again.',
};
