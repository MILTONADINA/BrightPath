/**
 * Feature 53 US-53.2 (client half): maps the backend's typed failure envelope
 *   { success: false, error: { code, request_id, details: { fields: [{ path, code }] } } }
 * to field errors and one summary. Text is chosen ONLY from the namespaced
 * code; the server's `message` (and any value it might echo) is never shown.
 */

export type TypedFailureKind =
  | "validation"
  | "unauthenticated"
  | "denied"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "unavailable"
  | "offline"
  | "unknown";

export interface TypedFailure {
  kind: TypedFailureKind;
  /** Stable envelope code, e.g. VALIDATION.FIELD_INVALID; null when absent. */
  code: string | null;
  /** Correlation id the user can quote to support; never a secret. */
  requestId: string | null;
  /** Field path (DTO property, dotted for nested) -> safe message. */
  fieldErrors: Record<string, string>;
}

const FIELD_MESSAGES: Record<string, string> = {
  "VALIDATION.FIELD_REQUIRED": "This field is required.",
  "VALIDATION.FIELD_INVALID": "Enter a value in the allowed format and range.",
  "VALIDATION.FIELD.UNKNOWN": "This field is not accepted here.",
  "VALIDATION.FIELD.AUTHORITY_REJECTED": "This field cannot be set here.",
  "VALIDATION.COLLECTION.TOO_LARGE": "Too many items. Remove some and try again.",
  "VALIDATION.COMBINATION.INVALID": "This value conflicts with another field.",
};

const SUMMARY_BY_KIND: Record<TypedFailureKind, string> = {
  validation: "Some values need attention. Check the highlighted fields.",
  unauthenticated: "Your session has ended. Sign in again to continue.",
  denied: "You do not have permission to make this change.",
  not_found: "This item is no longer available.",
  conflict: "This changed elsewhere. Reload and try again.",
  rate_limited: "Too many attempts. Wait a moment and try again.",
  unavailable: "The service is temporarily unavailable. Try again shortly.",
  offline: "You are offline. Nothing was saved. Reconnect and try again.",
  unknown: "Something went wrong. Nothing was saved. Try again.",
};

const SAFE_PATH = /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)*$/;
const SAFE_REQUEST_ID = /^[A-Za-z0-9-]{1,64}$/;
const MAX_FIELDS = 50;

type Envelope = {
  code?: unknown;
  request_id?: unknown;
  details?: { fields?: unknown };
};

function readEnvelope(error: unknown): { status?: number; envelope?: Envelope } {
  if (typeof error !== "object" || error === null) return {};
  const response = (error as { response?: { status?: unknown; data?: unknown } }).response;
  const status = typeof response?.status === "number" ? response.status : undefined;
  const data = response?.data;
  const envelope =
    typeof data === "object" && data !== null && typeof (data as { error?: unknown }).error === "object"
      ? ((data as { error: Envelope }).error ?? undefined)
      : undefined;
  return { status, envelope };
}

function isOffline(error: unknown, status: number | undefined): boolean {
  if (status !== undefined) return false;
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const code = (error as { code?: unknown } | null)?.code;
  return code === "ERR_NETWORK" || code === "ECONNABORTED";
}

export function failureKindFor(code: string | null, status: number | undefined): TypedFailureKind {
  if (code?.startsWith("VALIDATION.") || code === "BAD_REQUEST") return "validation";
  if (code === "UNAUTHORIZED" || status === 401) return "unauthenticated";
  if (code === "FORBIDDEN" || code === "MFA_REQUIRED" || status === 403) return "denied";
  if (code === "NOT_FOUND" || status === 404) return "not_found";
  if (code === "CONFLICT" || status === 409) return "conflict";
  if (code === "TOO_MANY_REQUESTS" || status === 429) return "rate_limited";
  if (status !== undefined && status >= 500) return "unavailable";
  if (status === 400 || status === 413 || status === 422) return "validation";
  return "unknown";
}

/** Field-level text for one issue code; unknown codes get the generic text. */
export function fieldErrorText(code: string | null | undefined): string {
  return (code && FIELD_MESSAGES[code]) || FIELD_MESSAGES["VALIDATION.FIELD_INVALID"];
}

export function parseTypedFailure(error: unknown): TypedFailure {
  const { status, envelope } = readEnvelope(error);
  if (!envelope && isOffline(error, status)) {
    return { kind: "offline", code: null, requestId: null, fieldErrors: {} };
  }
  const code = typeof envelope?.code === "string" ? envelope.code : null;
  const rawId = envelope?.request_id;
  const requestId = typeof rawId === "string" && SAFE_REQUEST_ID.test(rawId) ? rawId : null;
  const fieldErrors: Record<string, string> = {};
  const fields = envelope?.details?.fields;
  if (Array.isArray(fields)) {
    for (const issue of fields.slice(0, MAX_FIELDS)) {
      const path = (issue as { path?: unknown })?.path;
      if (typeof path !== "string" || !SAFE_PATH.test(path) || path in fieldErrors) continue;
      const issueCode = (issue as { code?: unknown }).code;
      fieldErrors[path] = fieldErrorText(typeof issueCode === "string" ? issueCode : null);
    }
  }
  return { kind: failureKindFor(code, status), code, requestId, fieldErrors };
}

/** One safe sentence for a banner or toast, plus the correlation id if any. */
export function failureSummaryText(failure: TypedFailure): string {
  const base = SUMMARY_BY_KIND[failure.kind];
  return failure.requestId ? `${base} (Reference: ${failure.requestId})` : base;
}

/** The first field (in the caller's visual order) that carries an error. */
export function firstInvalidField(
  failure: TypedFailure,
  orderedFields: readonly string[],
): string | undefined {
  return orderedFields.find((field) => failure.fieldErrors[field] !== undefined);
}
