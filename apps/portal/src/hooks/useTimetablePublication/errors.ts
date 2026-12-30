/**
 * Classify a failed timetable publication-operation request.
 *
 * Clients discriminate by the registered `code`, never by HTTP status alone
 * (features/README.md convention). The classification decides what happens to
 * the logical intent:
 *  - `ambiguous`: the request may have committed (no response, a 408, a 5xx, an
 *    idempotency claim still in progress or indeterminate). The intent and the
 *    exact payload are kept so a retry is the SAME request.
 *  - `refused`: the handler answered a definite domain refusal. Nothing was
 *    recorded (the database transaction rolled back), and the shared
 *    IdempotencyInterceptor has already marked this key, so the next attempt
 *    must use a fresh intent.
 *  - `blocked`: a guard refused before any handler ran (auth, capability, rate
 *    limit, operation not enabled). No key was reserved; the intent may be kept.
 */

export type TimetableFailureKind = "ambiguous" | "refused" | "blocked";

export interface TimetableFailure {
  kind: TimetableFailureKind;
  code: string;
  status: number | null;
  message: string;
  details: Record<string, unknown> | null;
}

export const TIMETABLE_ERROR = {
  POLICY_STALE: "TIMETABLE.POLICY_STALE",
  VALIDATION_FAILED: "TIMETABLE.VALIDATION_FAILED",
  VERSION_CONFLICT: "TIMETABLE.VERSION_CONFLICT",
  RESOURCE_CONFLICT: "TIMETABLE.RESOURCE_CONFLICT",
  NOT_PUBLISHED: "TIMETABLE.NOT_PUBLISHED",
  VERSION_NOT_FOUND: "TIMETABLE.VERSION_NOT_FOUND",
  POLICY_NOT_CONFIGURED: "TIMETABLE.POLICY_NOT_CONFIGURED",
  CAPABILITY_DENIED: "TIMETABLE.CAPABILITY_DENIED",
  INTENT_REUSED: "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST",
  OUTCOME_INDETERMINATE: "IDEMPOTENCY_OUTCOME_INDETERMINATE",
  COMPLETION_FAILED: "IDEMPOTENCY_COMPLETION_FAILED",
  OPERATION_DISABLED: "RELEASE.OPERATION.DISABLED",
  AUTHORITY_UNAVAILABLE: "RELEASE.AUTHORITY.UNAVAILABLE",
  LEGACY_AUTHORITY_UNAVAILABLE: "RELEASE_AUTHORITY_UNAVAILABLE",
} as const;

const AMBIGUOUS_CODES = new Set<string>([
  TIMETABLE_ERROR.OUTCOME_INDETERMINATE,
  TIMETABLE_ERROR.COMPLETION_FAILED,
  "IDEMPOTENCY_STORAGE_UNAVAILABLE",
]);

const BLOCKED_CODES = new Set<string>([
  TIMETABLE_ERROR.CAPABILITY_DENIED,
  TIMETABLE_ERROR.OPERATION_DISABLED,
  TIMETABLE_ERROR.AUTHORITY_UNAVAILABLE,
  TIMETABLE_ERROR.LEGACY_AUTHORITY_UNAVAILABLE,
]);

/**
 * The registered release-admission codes (O-53-4 / DC-5). Matched by code only:
 * a 404 or 503 without one of these codes is not a release refusal.
 */
const RELEASE_UNAVAILABLE_CODES = new Set<string>([
  TIMETABLE_ERROR.OPERATION_DISABLED,
  TIMETABLE_ERROR.AUTHORITY_UNAVAILABLE,
  TIMETABLE_ERROR.LEGACY_AUTHORITY_UNAVAILABLE,
]);

export const TIMETABLE_RELEASE_UNAVAILABLE_TITLE = "Not available in this release";

/** True when the active release does not admit the operation: a neutral state, not an error. */
export function isTimetableReleaseUnavailable(failure: Pick<TimetableFailure, "code">): boolean {
  return RELEASE_UNAVAILABLE_CODES.has(failure.code);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function classifyTimetableFailure(error: unknown): TimetableFailure {
  const response = isRecord(error) && isRecord(error.response) ? error.response : null;
  const status = response && typeof response.status === "number" ? response.status : null;
  const body = response && isRecord(response.data) ? response.data : null;
  const envelope = body && isRecord(body.error) ? body.error : body;
  const code = envelope && typeof envelope.code === "string" ? envelope.code : "";
  const message =
    envelope && typeof envelope.message === "string" ? envelope.message : "";
  const details = envelope && isRecord(envelope.details) ? envelope.details : null;

  let kind: TimetableFailureKind;
  if (status === null || ((status === 408 || status >= 500) && !BLOCKED_CODES.has(code))) kind = "ambiguous";
  else if (AMBIGUOUS_CODES.has(code)) kind = "ambiguous";
  // A bare 409 with no code is the interceptor's "already being processed".
  else if (status === 409 && (code === "" || code === "CONFLICT")) kind = "ambiguous";
  else if (BLOCKED_CODES.has(code) || status === 401 || status === 403 || status === 429)
    kind = "blocked";
  else if (status === 404 && code === "") kind = "blocked";
  else kind = "refused";

  return { kind, code, status, message, details };
}

/** Plain-language copy per registered code; never internal ids or stack text. */
export function timetableFailureCopy(failure: TimetableFailure): string {
  switch (failure.code) {
    case TIMETABLE_ERROR.POLICY_STALE:
      return "The offering or accommodation policy changed after this was prepared. Nothing was recorded and the current schedule is unchanged. Review it again under the current policy.";
    case TIMETABLE_ERROR.VALIDATION_FAILED:
      return "The server refused this request because it does not pass validation. Nothing was changed.";
    case TIMETABLE_ERROR.VERSION_CONFLICT:
      return "The timetable changed since you loaded it. The previous publication is preserved. Reload and review.";
    case TIMETABLE_ERROR.RESOURCE_CONFLICT:
      return "A room, teacher or class is already reserved for an overlapping time. The previous publication is preserved.";
    case TIMETABLE_ERROR.NOT_PUBLISHED:
      return "This version is not the current published timetable, or a withdrawal is already recorded for it.";
    case TIMETABLE_ERROR.VERSION_NOT_FOUND:
      return "This timetable version was not found.";
    case TIMETABLE_ERROR.POLICY_NOT_CONFIGURED:
      return "No timetable policy is configured for this school, so this operation is not available.";
    case TIMETABLE_ERROR.INTENT_REUSED:
      return "This request was already used for different content. Reload to see what was recorded.";
    case TIMETABLE_ERROR.OUTCOME_INDETERMINATE:
    case TIMETABLE_ERROR.COMPLETION_FAILED:
      return "We could not confirm whether the earlier attempt was recorded. Reload to check before trying again.";
    case TIMETABLE_ERROR.CAPABILITY_DENIED:
      return "You do not have permission for this timetable operation.";
    case TIMETABLE_ERROR.OPERATION_DISABLED:
    case TIMETABLE_ERROR.AUTHORITY_UNAVAILABLE:
    case TIMETABLE_ERROR.LEGACY_AUTHORITY_UNAVAILABLE:
      return "This timetable operation is not available in this release for your school. Nothing was changed.";
    default:
      break;
  }
  if (failure.kind === "ambiguous") {
    return "The connection was interrupted, so we do not know whether this was recorded. Retry the same request; it will not be applied twice.";
  }
  if (failure.status === 429) return "Too many requests. Wait a moment and try again.";
  if (failure.status === 401 || failure.status === 403) {
    return "You do not have permission for this timetable operation.";
  }
  return "The request was refused. Nothing was changed.";
}

/** The validation error types the server attached to a VALIDATION_FAILED refusal. */
export function validationErrorTypes(failure: TimetableFailure): string[] {
  const errors = failure.details?.errors;
  if (!Array.isArray(errors)) return [];
  return errors
    .map((e) => (isRecord(e) && typeof e.type === "string" ? e.type : null))
    .filter((t): t is string => t !== null);
}
