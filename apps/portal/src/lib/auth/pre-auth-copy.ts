/**
 * Feature 25 (BP-ERROR-CONTRACT-001; FR-008, Edge Case "Validation error on
 * pre-auth screens") - identity-opaque copy for the portal's pre-authentication
 * screens (sign in, password reset).
 *
 * Rules:
 * - No raw provider `error.message` ever reaches the screen: a provider's
 *   "User not found" / "Email not confirmed" / "Invalid login credentials"
 *   wording would turn the form into an account-existence oracle
 *   (INV-SEC-020). Known and unknown accounts get the same copy.
 * - A password-reset request always ends in the same "if an account exists,
 *   a link was sent" confirmation, whether the provider accepted it or
 *   rejected it for an account-related reason.
 * - The only distinct outcomes are ones the account's existence cannot cause:
 *   local email-format validation, the network being unreachable, and
 *   request throttling. They keep the entered text so the user can retry.
 * - This module only maps outcomes to copy. The transitional browser Auth
 *   calls stay where they are (ADR-005 is a separate lane).
 */
import { GENERIC_LOGIN_FAILURE } from "@/lib/auth/primary-auth-errors";

export interface PreAuthCopy {
  readonly title: string;
  readonly description: string;
  readonly variant?: "destructive";
}

export type PreAuthFailureClass = "network" | "rate_limited" | "other";

/** Local, input-format-only sign-in validation copy (not account-dependent). */
export const EMAIL_ONLY_SIGN_IN = "Please sign in with your email address";

export const LOGIN_FAILURE_COPY: PreAuthCopy = Object.freeze({
  title: "Sign-in failed",
  description: GENERIC_LOGIN_FAILURE,
  variant: "destructive",
});

export const RESET_CONFIRMATION_COPY: PreAuthCopy = Object.freeze({
  title: "Check your email",
  description:
    "If an account exists for that email address, we have sent a link to reset your password.",
});

export const INVALID_EMAIL_COPY: PreAuthCopy = Object.freeze({
  title: "Check the email address",
  description: "Enter a valid email address, for example name@school.org.",
  variant: "destructive",
});

export const NETWORK_COPY: PreAuthCopy = Object.freeze({
  title: "Could not connect",
  description:
    "We could not reach BrightPath. Check your connection and try again. What you entered has been kept.",
  variant: "destructive",
});

export const RATE_LIMITED_COPY: PreAuthCopy = Object.freeze({
  title: "Too many attempts",
  description:
    "Please wait a few minutes before trying again. What you entered has been kept.",
  variant: "destructive",
});

const EMAIL_FORMAT = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Local email-format check; says nothing about whether an account exists. */
export function isValidEmailFormat(value: string): boolean {
  return EMAIL_FORMAT.test(value);
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Classify a pre-auth failure by transport facts only (status, error name,
 * connectivity). Message text is never inspected for account wording.
 */
export function classifyPreAuthFailure(error: unknown): PreAuthFailureClass {
  const r = record(error);
  const status = typeof r?.status === "number" ? r.status : null;
  if (status === 429) return "rate_limited";
  const name = typeof r?.name === "string" ? r.name : "";
  if (name === "AuthRetryableFetchError" || status === 0) return "network";
  if (error instanceof TypeError) return "network"; // fetch() network failure
  if (typeof navigator !== "undefined" && navigator.onLine === false) return "network";
  return "other";
}

/**
 * Copy for a failed sign-in: a `{ success: false, error }` result string or a
 * thrown value. Only the local email-only validation string is passed through;
 * everything else is the single generic failure.
 */
export function loginFailureCopy(failure: unknown): PreAuthCopy {
  if (failure === EMAIL_ONLY_SIGN_IN) {
    return { title: "Use your email address", description: EMAIL_ONLY_SIGN_IN, variant: "destructive" };
  }
  if (typeof failure !== "string") {
    const failureClass = classifyPreAuthFailure(failure);
    if (failureClass === "network") return NETWORK_COPY;
    if (failureClass === "rate_limited") return RATE_LIMITED_COPY;
  }
  return LOGIN_FAILURE_COPY;
}

export interface PasswordResetOutcome {
  readonly copy: PreAuthCopy;
  /**
   * True when the screen shows the confirmation (and may close the form and
   * clear the address). False keeps the form and the entered address.
   */
  readonly confirmed: boolean;
}

/**
 * Outcome of a password-reset request. `error` is the provider error (or a
 * thrown value), or null on acceptance. Every account-dependent rejection
 * collapses into the same confirmation as success.
 */
export function passwordResetOutcome(error: unknown): PasswordResetOutcome {
  if (error === null || error === undefined) {
    return { copy: RESET_CONFIRMATION_COPY, confirmed: true };
  }
  const failureClass = classifyPreAuthFailure(error);
  if (failureClass === "network") return { copy: NETWORK_COPY, confirmed: false };
  if (failureClass === "rate_limited") return { copy: RATE_LIMITED_COPY, confirmed: false };
  return { copy: RESET_CONFIRMATION_COPY, confirmed: true };
}
