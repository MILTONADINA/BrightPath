/**
 * Feature 65: typed error discrimination. Clients discriminate by the response `code`
 * (features/README.md convention), never by HTTP status. Error bodies never echo the
 * submitted content, so neither does the UI.
 */

export interface LmsFailingInput {
  input: string;
  reason: string;
}

export type LmsModelErrorKind =
  | "denied"
  | "anchor_invalid"
  | "published_immutable"
  | "version_conflict"
  | "policy_invalid"
  | "creator_stale"
  | "not_open"
  | "payload_invalid"
  | "mutable_field_forbidden"
  | "intent_reused"
  | "rate_limited"
  | "validation"
  | "network"
  | "unknown";

export interface LmsModelError {
  kind: LmsModelErrorKind;
  code: string | null;
  message: string;
  failingInputs: LmsFailingInput[];
}

/**
 * Codes that must render the neutral denied state: a missing capability, the disabled-
 * operation response and a not-found all look the same, so existence never leaks.
 */
const DENIED_CODES = new Set([
  "LMS_CAPABILITY_DENIED",
  "RELEASE_AUTHORITY_UNAVAILABLE",
  "RELEASE.OPERATION.DISABLED",
  "RELEASE.AUTHORITY.UNAVAILABLE",
  "NOT_FOUND",
  "FORBIDDEN",
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  "OPERATION.NOT_PERMITTED",
  "INSUFFICIENT_PERMISSIONS",
]);

const CODE_KIND: Record<string, LmsModelErrorKind> = {
  ASSIGNMENT_ANCHOR_INVALID: "anchor_invalid",
  ASSIGNMENT_PUBLISHED_IMMUTABLE: "published_immutable",
  ASSIGNMENT_VERSION_CONFLICT: "version_conflict",
  ASSIGNMENT_POLICY_INVALID: "policy_invalid",
  ASSIGNMENT_CREATOR_STALE: "creator_stale",
  ASSIGNMENT_NOT_OPEN: "not_open",
  ASSIGNMENT_MUTABLE_POLICY_FIELD_FORBIDDEN: "mutable_field_forbidden",
  SUBMISSION_PAYLOAD_INVALID: "payload_invalid",
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: "intent_reused",
  TOO_MANY_REQUESTS: "rate_limited",
  "VALIDATION.FAILED": "validation",
};

/** Messages owned by the UI, so a server message can never leak protected detail. */
export const LMS_MODEL_ERROR_MESSAGES: Record<LmsModelErrorKind, string> = {
  denied: "This area is not available.",
  anchor_invalid: "Choose exactly one course offering, or one class and subject from your school.",
  published_immutable: "This assignment is published and cannot be edited. Request an extension or correction instead.",
  version_conflict: "Someone else changed this assignment. Reload it and try again.",
  policy_invalid: "Publication was refused. Fix the inputs listed below.",
  creator_stale: "Your staff assignment changed since this draft was created, so it cannot be published.",
  not_open: "Only a published assignment can be extended or corrected.",
  payload_invalid: "The submission content does not match the assignment format.",
  mutable_field_forbidden: "Late penalties and publication flags cannot be set on an assignment.",
  intent_reused: "This request was already used for a different change. Start the action again.",
  rate_limited: "Too many requests. Wait a moment and try again.",
  validation: "Some fields are not valid. Check the form and try again.",
  network: "You appear to be offline. This page works online only; unsaved text is lost.",
  unknown: "Something went wrong. Try again or contact support.",
};

const FAILING_INPUT_LABELS: Record<string, string> = {
  max_score: "Maximum score",
  score_unit: "Score unit",
  score_precision: "Score precision",
  due_local: "Due date and time",
  component_ref: "Assessment component",
  component_weight: "Component weight",
  submission_format: "Submission format",
  attempts_allowed: "Attempts allowed",
  text_max_chars: "Text length limit",
  accommodation_rule_ref: "Accommodation rule",
  extension_rule_ref: "Extension rule",
  lateness_rule_ref: "Lateness rule",
  correction_rule_ref: "Correction rule",
  appeal_rule_ref: "Appeal rule",
  creator: "Creator staff assignment",
  changes: "Changed terms",
  decision: "Decision",
  deduction_points: "Deduction points",
};

export function labelFailingInput(input: LmsFailingInput): string {
  const label = FAILING_INPUT_LABELS[input.input] ?? input.input;
  return `${label}: ${input.reason.replace(/_/g, " ")}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function readFailingInputs(details: unknown): LmsFailingInput[] {
  if (!isRecord(details) || !Array.isArray(details.failing_inputs)) return [];
  return details.failing_inputs
    .filter((f): f is Record<string, unknown> => isRecord(f))
    .map((f) => ({ input: String(f.input ?? ""), reason: String(f.reason ?? "invalid") }))
    .filter((f) => f.input !== "");
}

/** Reads `{ error: { code, details } }` (or a bare `{ code }`) from an axios-style error. */
export function parseLmsModelError(error: unknown): LmsModelError {
  const response = isRecord(error) && isRecord(error.response) ? error.response : null;
  if (!response) {
    const offline = typeof navigator !== "undefined" && navigator.onLine === false;
    const kind: LmsModelErrorKind = offline || (isRecord(error) && error.code === "ERR_NETWORK") ? "network" : "unknown";
    return { kind, code: null, message: LMS_MODEL_ERROR_MESSAGES[kind], failingInputs: [] };
  }
  const body = isRecord(response.data) ? response.data : {};
  const envelope = isRecord(body.error) ? body.error : body;
  const code = typeof envelope.code === "string" ? envelope.code : null;
  const kind: LmsModelErrorKind = code && DENIED_CODES.has(code) ? "denied" : (code && CODE_KIND[code]) || "unknown";
  return {
    kind,
    code,
    message: LMS_MODEL_ERROR_MESSAGES[kind],
    failingInputs: kind === "policy_invalid" ? readFailingInputs(envelope.details) : [],
  };
}

/** A fresh intent id for one user intent; a retry of the same intent reuses it. */
export function newLmsIntentId(): string {
  return crypto.randomUUID();
}
