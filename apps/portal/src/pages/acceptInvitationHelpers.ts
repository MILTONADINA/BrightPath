import { z } from "zod";
import { supabase } from "@/lib/auth/supabase-client"; // transitional path only
import { getBffAuthAdapter } from "@/lib/bff/web-session/auth-adapter";
import { BFF_CEREMONY_UNAVAILABLE_MESSAGE } from "@/lib/bff/web-session/provider-ceremony";
import { isBffSessionMode } from "@/lib/bff/web-session/session-mode.config";
import {
  getRedeemableInvitationEmail,
  USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
} from "@/lib/invitations/invitationEmail";
import { setupSchema } from "./acceptInvitationSchema";
import { GENERIC_LOGIN_FAILURE } from "@/lib/auth/primary-auth-errors";
import {
  isLegacyProviderAuthAllowed,
  PROVIDER_AUTH_DISABLED_MESSAGE,
} from "@/lib/web-session/provider-auth-gate";
import { assertBrowserAuthCeremonyAllowed } from "@/lib/bff/bff-ceremony-guard";

export type ValidationErrors = Record<string, string>;

/**
 * Validate the password form and return validation errors (or null if valid).
 */
export function validatePasswordForm(
  password: string,
  confirmPassword: string
): ValidationErrors | null {
  try {
    setupSchema.parse({ password, confirmPassword });
    return null;
  } catch (err) {
    if (err instanceof z.ZodError) {
      const errors: ValidationErrors = {};
      err.issues.forEach((error) => {
        if (error.path[0]) {
          errors[error.path[0].toString()] = error.message;
        }
      });
      return errors;
    }
    return { form: "Invalid form data" };
  }
}

/**
 * Feature 96 (FR-009, Screen Requirements "Accept screen"): the preview never
 * returns the full address, username or display name, so sign-up carries only
 * the address the invitee typed. The backend binds the profile name from the
 * invitation itself and refuses any address other than the bound one.
 */
export interface InvitationForSignup {
  email: string | null | undefined;
}

type InvitedAuthResult = {
  userId: string | null;
  error: string | null;
};

const DIFFERENT_ACCOUNT_MESSAGE =
  "You are signed in with a different email. Sign out before accepting this invitation.";

async function findAuthenticatedInvitee(
  invitationEmail: string,
): Promise<InvitedAuthResult | null> {
  // FR-004: invitation acceptance has no BFF ceremony yet. Both sign-up and
  // sign-in pass through here first, so BFF mode denies before supabase.auth.
  assertBrowserAuthCeremonyAllowed("invitation-accept");
  const { data, error } = await supabase.auth.getSession();
  if (error) return { userId: null, error: error.message };

  const currentUser = data.session?.user;
  if (!currentUser) return null;
  if (currentUser.email?.trim().toLowerCase() !== invitationEmail) {
    return { userId: null, error: DIFFERENT_ACCOUNT_MESSAGE };
  }
  return { userId: currentUser.id, error: null };
}

/**
 * Create the invited identity, or resume it when a prior backend-acceptance
 * attempt failed after Supabase Auth had already succeeded.
 */
export async function signUpInvitedUser(
  invitation: InvitationForSignup,
  password: string,
): Promise<InvitedAuthResult> {
  const email = getRedeemableInvitationEmail(invitation.email);
  if (!email) {
    return {
      userId: null,
      error: USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
    };
  }
  const normalizedEmail = email.toLowerCase();
  // Feature 42 FR-002: browser invitation signup is provider Auth; no NestJS
  // invitation ceremony is specified, so it stays disabled outside legacy mode.
  if (!isLegacyProviderAuthAllowed()) {
    return { userId: null, error: PROVIDER_AUTH_DISABLED_MESSAGE };
  }

  // FR-005: no BFF signup ceremony exists yet, and the BFF principal carries no
  // email to match the invitation against. BFF mode fails closed.
  if (isBffSessionMode()) return { userId: null, error: BFF_CEREMONY_UNAVAILABLE_MESSAGE };

  const authenticatedInvitee = await findAuthenticatedInvitee(normalizedEmail);
  if (authenticatedInvitee) return authenticatedInvitee;

  assertBrowserAuthCeremonyAllowed("sign-up");
  const { data: authData, error: signUpError } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: password,
    options: {
      emailRedirectTo: `${window.location.origin}/`,
    },
  });

  if (signUpError) {
    if (signUpError.message.includes("already registered")) {
      // A first attempt can create Auth successfully and then lose a transient
      // backend acceptance. If its session was not retained, the same password
      // proves control and restores an authenticated identity for a safe retry.
      const { data: signInData, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
      if (
        !signInError &&
        signInData.user?.email?.toLowerCase() === normalizedEmail
      ) {
        return { userId: signInData.user.id, error: null };
      }
      return {
        userId: null,
        error:
          "This email is already registered. Enter its existing password to resume this invitation.",
      };
    }
    return { userId: null, error: signUpError.message };
  }

  if (!authData.user) {
    return { userId: null, error: "Failed to create account" };
  }

  return { userId: authData.user.id, error: null };
}

/**
 * Sign the user in after accepting the invitation.
 */
export async function signInInvitedUser(email: string, password: string): Promise<void> {
  const normalizedEmail = email.trim().toLowerCase();
  if (isBffSessionMode()) {
    // Same-origin web-session login; the adapter's errors are already opaque.
    const result = await getBffAuthAdapter().signIn(normalizedEmail, password);
    if (result.error || !result.principal) throw result.error ?? new Error(GENERIC_LOGIN_FAILURE);
    return;
  }
  if (!isLegacyProviderAuthAllowed()) throw new Error(PROVIDER_AUTH_DISABLED_MESSAGE);
  const authenticatedInvitee = await findAuthenticatedInvitee(normalizedEmail);
  if (authenticatedInvitee?.userId) return;
  if (authenticatedInvitee?.error) {
    throw new Error(authenticatedInvitee.error);
  }

  try {
    const { error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) throw new Error(GENERIC_LOGIN_FAILURE);
  } catch {
    throw new Error(GENERIC_LOGIN_FAILURE);
  }
}
