import {
  completeLink,
  webSessionLogin,
  WebSessionError,
} from "@/lib/api/auth/web-session";
import { PROVIDER_AUTH_DISABLED_MESSAGE } from "@/lib/web-session/provider-auth-gate";

/**
 * FR-011 / FR-002 / FR-003 / US-05.3 (ADR-005): invitation acceptance runs only
 * through NestJS. The browser never creates, reads or holds a provider
 * session: the initial password is set through the single-use setup link
 * (POST /auth/setup/complete via completeLink), the portal session is opened by
 * the BFF (webSessionLogin), and the invitation is redeemed by the backend
 * (POST /onboarding/invitation/accept). No client password composition rule is
 * invented here: the provider policy is authoritative.
 */

export type ValidationErrors = Record<string, string>;

/** One identity-opaque refusal for unknown, used, expired or swapped links. */
export const INVITATION_LINK_REFUSAL =
  "This invitation link cannot be used. Ask your school administrator to send a new invitation.";

/** One identity-opaque refusal for an acceptance the backend did not complete. */
export const INVITATION_ACCEPT_REFUSAL =
  "This invitation could not be accepted with these details. Check them, or ask your school administrator to send a new invitation.";

export const SETUP_LINK_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Reads an initial-password (setup) artifact from the URL fragment, which is
 * never sent to a server. Only `purpose=setup` is honoured here; a recovery
 * artifact belongs to the reset-password landing.
 */
export function readSetupLinkFragment(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  if (params.get("purpose") !== "setup") return null;
  const token = params.get("token");
  return token && SETUP_LINK_TOKEN_PATTERN.test(token) ? token : null;
}

/** Presence and match only; the provider password policy decides strength. */
export function validatePasswordForm(
  password: string,
  confirmPassword: string,
  requireConfirmation = true,
): ValidationErrors | null {
  const errors: ValidationErrors = {};
  if (password.length === 0) errors.password = "Enter your password";
  if (requireConfirmation && password !== confirmPassword) {
    errors.confirmPassword = "Passwords don't match";
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

export type AcceptInvitationCall = (invitationToken: string) => Promise<void>;

export interface InvitationAcceptance {
  /** Invitation mailbox from the backend preview; sent exactly as stored. */
  email: string;
  /** Password exactly as typed: no trim, no truncation, no normalisation. */
  password: string;
  /** The invitation capability from the URL query. */
  invitationToken: string;
  accept: AcceptInvitationCall;
}

export interface InvitationSetupAcceptance extends InvitationAcceptance {
  /** Single-use setup artifact from the URL fragment. */
  setupToken: string;
  /** One intent per page visit, so a lost response is retried idempotently. */
  intentId: string;
}

export class InvitationFlowError extends Error {
  constructor(
    message: string,
    readonly stage: "setup" | "sign_in" | "accept",
  ) {
    super(message);
    this.name = "InvitationFlowError";
  }
}

function refusalFor(error: unknown, stage: InvitationFlowError["stage"]): InvitationFlowError {
  if (error instanceof InvitationFlowError) return error;
  if (stage === "setup") {
    // completeLink answers one generic refusal for unknown/used/expired/
    // swapped artifacts; only an unavailable/disabled class is distinguished.
    const unavailable =
      error instanceof WebSessionError &&
      (error.failure === "unavailable" || error.failure === "disabled");
    return new InvitationFlowError(
      unavailable ? error.message : INVITATION_LINK_REFUSAL,
      stage,
    );
  }
  if (stage === "sign_in") {
    return new InvitationFlowError(
      error instanceof WebSessionError
        ? error.message
        : "Sign-in is temporarily unavailable. Please try again shortly.",
      stage,
    );
  }
  return new InvitationFlowError(INVITATION_ACCEPT_REFUSAL, stage);
}

/** Existing provider subject: open the BFF session, then redeem the invitation. */
export async function signInAndAcceptInvitation(
  input: InvitationAcceptance,
): Promise<void> {
  try {
    await webSessionLogin(input.email, input.password);
  } catch (error) {
    throw refusalFor(error, "sign_in");
  }
  try {
    await input.accept(input.invitationToken);
  } catch (error) {
    throw refusalFor(error, "accept");
  }
}

/**
 * Setup-link holder: set the initial password through NestJS, open the BFF
 * session with it, then redeem the invitation. Each step is idempotent or
 * safely repeatable, so a retry after a lost response never needs a new link.
 */
export async function completeSetupAndAcceptInvitation(
  input: InvitationSetupAcceptance,
): Promise<void> {
  try {
    await completeLink("setup", input.setupToken, input.password, input.intentId);
  } catch (error) {
    throw refusalFor(error, "setup");
  }
  await signInAndAcceptInvitation(input);
}

// ---------------------------------------------------------------------------
// Legacy entry points (feature 42/96 callers). Under FR-002 / ADR-005 the
// browser never creates a provider identity: sign-up is refused without any
// provider call, and sign-in opens the BFF session only.
// ---------------------------------------------------------------------------

/** Feature 96: sign-up carries only the address the invitee typed. */
export interface InvitationForSignup {
  email: string | null | undefined;
}

export type InvitedAuthResult = {
  userId: string | null;
  error: string | null;
};

/** Browser invitation sign-up is absent; the setup link sets the password. */
export async function signUpInvitedUser(
  _invitation: InvitationForSignup,
  _password: string,
): Promise<InvitedAuthResult> {
  return { userId: null, error: PROVIDER_AUTH_DISABLED_MESSAGE };
}

/** Open the BFF session for an invitee; refusals are identity-opaque. */
export async function signInInvitedUser(email: string, password: string): Promise<void> {
  try {
    await webSessionLogin(email.trim().toLowerCase(), password);
  } catch (error) {
    throw refusalFor(error, "sign_in");
  }
}
