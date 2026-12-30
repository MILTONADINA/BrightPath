/**
 * The ONE feature-21 error mapper (FR-007, FR-019, FR-026).
 *
 * Discrimination is by the registered envelope code only
 * (`response.data.error.code`), never by HTTP status or by the server message
 * text, and the server message is never displayed (it may differ from the
 * approved copy). Every invitation refusal maps to one generic outcome so the
 * screen never says why a link failed.
 */
import { IdentityApiError } from "./identity-api";

export type IdentityOutcomeKind =
  | "refused" // invitation refusal: one generic copy, never the reason
  | "denied" // disabled operation, forbidden, out-of-scope or not found
  | "unavailable" // release authority or identity configuration unavailable
  | "quota" // invitation quota or rate limit reached
  | "not_issued" // FR-020 non-revealing issue conflict
  | "proof_refused" // US-21.4 neutral code/contact refusal (never says which)
  | "conflict" // stale version (compare-and-set) or concurrent change
  | "reauth" // fresh sign-in needed before an authority-changing action
  | "invalid" // input rejected by the server
  | "indeterminate" // no answer: the outcome is unknown, retry the same intent
  | "offline" // the device is offline; nothing was sent or queued
  | "error"; // anything else

export interface IdentityOutcome {
  kind: IdentityOutcomeKind;
  requestId: string | null;
  retryAfterSeconds: number | null;
}

/** The surface decides how refusals collapse. */
export type IdentityErrorSurface = "accept" | "staff";

const REFUSAL_CODES = new Set([
  "IDENTITY.INVITATION.REFUSED",
]);

const DENIED_CODES = new Set([
  "RELEASE.OPERATION.DISABLED",
  "FORBIDDEN",
  "OPERATION.NOT_PERMITTED",
  "IDENTITY.CONTEXT.DENIED",
  "RELATIONSHIP.NOT_FOUND",
  "RESOURCE.NOT_FOUND",
  "NOT_FOUND",
]);

const UNAVAILABLE_CODES = new Set([
  "IDENTITY.CONTACT_CHANGE.UNAVAILABLE",
  "RELEASE_AUTHORITY_UNAVAILABLE",
  "RELEASE.AUTHORITY.UNAVAILABLE",
  "IDENTITY.CONFIG.UNAVAILABLE",
]);

const QUOTA_CODES = new Set([
  "IDENTITY.INVITATION.QUOTA",
  "IDENTITY.CONTACT_CHANGE.BUDGET",
  "TOO_MANY_REQUESTS",
]);

const CONFLICT_CODES = new Set([
  "IDENTITY.INVITATION.CONFLICT",
  "IDENTITY.CONTACT_CHANGE.OPEN",
  "IDENTITY.CONTACT_CHANGE.STATE",
  "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST",
  "RELATIONSHIP.CONFLICT",
  "CONFLICT",
]);

const INVALID_CODES = new Set([
  "BAD_REQUEST",
  "VALIDATION.FIELD_REQUIRED",
  "VALIDATION.FIELD_INVALID",
  "RELATIONSHIP.INVALID",
  "IDENTITY.STATUS.EDGE_FORBIDDEN",
]);

interface TransportShape {
  response?: {
    status?: number;
    data?: unknown;
    headers?: Record<string, unknown>;
  };
}

function envelopeCode(data: unknown): string | null {
  if (typeof data !== "object" || data === null) return null;
  const error = (data as { error?: unknown }).error;
  if (typeof error !== "object" || error === null) return null;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

/** Setup may already have granted; no other refusal is a successful outcome. */
export function isInvitationAlreadyAccepted(error: unknown): boolean {
  const transport = (error instanceof IdentityApiError ? error.original : error) as TransportShape | null;
  return envelopeCode(transport?.response?.data) === "IDENTITY.INVITATION.ALREADY_ACCEPTED";
}

function headerValue(headers: Record<string, unknown> | undefined, name: string): string | null {
  if (!headers) return null;
  const value = headers[name] ?? headers[name.toLowerCase()];
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function retryAfter(headers: Record<string, unknown> | undefined): number | null {
  const raw = headerValue(headers, "retry-after");
  if (raw === null) return null;
  const seconds = Number(raw);
  return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds) : null;
}

function isOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/** Map one failure to the outcome a feature-21 screen renders. */
export function mapIdentityError(
  error: unknown,
  surface: IdentityErrorSurface = "staff",
): IdentityOutcome {
  const sentRequestId = error instanceof IdentityApiError ? error.requestId : null;
  const transport = (error instanceof IdentityApiError ? error.original : error) as
    | TransportShape
    | null
    | undefined;
  const response = transport?.response;
  const requestId = headerValue(response?.headers, "x-request-id") ?? sentRequestId;
  const outcome = (kind: IdentityOutcomeKind, after: number | null = null): IdentityOutcome => ({
    kind,
    requestId,
    retryAfterSeconds: after,
  });

  if (!response) return outcome(isOffline() ? "offline" : "indeterminate");

  const code = envelopeCode(response.data);
  if (code && UNAVAILABLE_CODES.has(code)) return outcome("unavailable");
  const serverFault = typeof response.status === "number" && response.status >= 500;
  if (surface === "accept") {
    // Every definitive answer on the accept surface is the one generic refusal
    // (expired, revoked, replayed, wrong account, malformed or unknown link).
    // A server fault is not definitive: the outcome is unknown, keep the intent.
    if (code && QUOTA_CODES.has(code)) return outcome("quota", retryAfter(response.headers));
    if (code === "UNAUTHORIZED") return outcome("reauth");
    if (serverFault && !(code && REFUSAL_CODES.has(code))) return outcome("indeterminate");
    return outcome("refused");
  }
  if (code && REFUSAL_CODES.has(code)) return outcome("refused");
  if (code && DENIED_CODES.has(code)) return outcome("denied");
  if (code && QUOTA_CODES.has(code)) return outcome("quota", retryAfter(response.headers));
  if (code === "IDENTITY.INVITATION.NOT_ISSUED") return outcome("not_issued");
  if (code === "IDENTITY.CONTACT_CHANGE.NOT_STARTED") return outcome("not_issued");
  if (code === "IDENTITY.CONTACT_CHANGE.REFUSED") return outcome("proof_refused");
  if (code && CONFLICT_CODES.has(code)) return outcome("conflict");
  if (code === "UNAUTHORIZED") return outcome("reauth");
  if (code && INVALID_CODES.has(code)) return outcome("invalid");
  // An unrecognised server fault on a mutation may still have taken effect.
  return outcome(serverFault ? "indeterminate" : "error");
}

/** The approved invitation refusal copy (spec UX content, line 527). */
export const IDENTITY_INVITATION_REFUSAL_COPY =
  "This link can't be used. Ask your school to send a new one.";
