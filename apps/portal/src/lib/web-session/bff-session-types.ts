/**
 * Feature 42 browser-safe session types. These mirror the backend
 * `BffPrincipalDto` / `BffSessionStatusDto` (backend/src/auth/dto/
 * bff-web-session.dto.ts) and carry no provider token, handle or session id.
 */
export interface BffPrincipal {
  userId: string;
  tenantId: string | null;
  role: string;
  mustChangePassword: boolean;
  assurance?: 'aal1' | 'aal2';
  mfaRequired?: boolean;
  /** ADR-007 §7 opaque per-account subject reference (status read); compared instead of `userId`. */
  subjectReference: string;
}

/** Why sign-in cannot run right now. Copy is generic and identity-opaque. */
/** `busy`: a status read stayed throttled (429); the session stands and the next read retries (INV-SEC-197). */
export type BffUnavailableReason = "disabled" | "degraded" | "offline" | "busy";

export type BffSessionState =
  | { kind: "unknown" }
  | { kind: "anonymous" }
  | { kind: "authenticated"; principal: BffPrincipal }
  /** ADR-007 §7: sign-in/refresh stood, the stage-two status read is not enabled: no principal exists. */
  | { kind: "operations_not_enabled" }
  /** Terminal fence (401/403/409 or ambiguous refresh): a fresh ceremony is required. */
  | { kind: "reauth_required" }
  | { kind: "unavailable"; reason: BffUnavailableReason };

export type BffLoginResult =
  | { ok: true; principal: BffPrincipal }
  /** ADR-007 §7: signed in, no principal readable (stage-two status not enabled). */
  | { ok: true; principal: null; subjectReference: string }
  | { ok: false; reason: "invalid" | "throttled" | "rejected" | BffUnavailableReason };

export type BffRefreshOutcome =
  | "refreshed"
  | "reauth_required"
  | "throttled"
  | "unavailable";

export type BffRevocationOutcome =
  /** The server confirmed (or reconciled) the revocation. */
  | "revoked"
  /** The response was lost twice; local private state was purged anyway. */
  | "unconfirmed"
  /** Reload lost the CSRF proof and the status read that recovers it is release-refused: no logout could be sent. */
  | "release-unavailable"
  /** The operation is not registered/admitted in this release. */
  | "disabled";

/** Generic, identity-opaque copy (Screen Requirements, feature 42). */
export const BFF_COPY = {
  invalid: "Invalid email or password",
  throttled: "Too many attempts. Try again later.",
  rejected: "Sign-in could not be completed. Reload the page and try again.",
  disabled: "Sign-in is not available for this portal right now.",
  notEnabled: "This service is not enabled yet",
  degraded: "Sign-in is temporarily unavailable",
  busy: "The service is busy. Retrying in a moment.",
  offline: "You are offline. Nothing was saved. Reconnect to sign in.",
  reauth: "Your session has ended. Please sign in again.",
  recoveryUnavailable:
    "Password recovery is not available here yet. Ask your administrator for a new invitation.",
  signupUnavailable:
    "Self-service sign-up is not available. Ask your administrator for an invitation.",
  oauthDisabled: "Social sign-in is turned off for this portal.",
  signOutReleaseUnavailable: "Sign-out will complete when this service is enabled",
  signOutUnconfirmed:
    "We could not confirm sign-out with the server. Close this browser window to finish signing out.",
} as const;

export function loginFailureCopy(reason: Exclude<BffLoginResult, { ok: true }>["reason"]): string {
  return BFF_COPY[reason];
}
