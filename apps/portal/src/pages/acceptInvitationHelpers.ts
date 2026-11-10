import { z } from "zod";
import { supabase } from "@/lib/auth/supabase-client";
import {
  getRedeemableInvitationEmail,
  USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
} from "@/lib/invitations/invitationEmail";
import { setupSchema } from "./acceptInvitationSchema";
import { GENERIC_LOGIN_FAILURE } from "@/lib/auth/primary-auth-errors";
import { bffStatus, isBffWebSessionEnabled } from "@/lib/auth/bff-web-session";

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

export interface InvitationForSignup {
  email: string | null | undefined;
  display_name: string;
  username: string;
}

type InvitedAuthResult = {
  userId: string | null;
  error: string | null;
};

const DIFFERENT_ACCOUNT_MESSAGE =
  "You are signed in with a different email. Sign out before accepting this invitation.";

// TODO: account creation for an invitee with no BrightPath account has no BFF
// route on this branch (ADR-005). Until one exists, the invitee signs in first.
const BFF_INVITATION_SIGN_IN_MESSAGE =
  "Sign in to your BrightPath account, then open this invitation again. Accepting an invitation for a new account is not available in this portal yet.";

async function findAuthenticatedInvitee(
  invitationEmail: string,
): Promise<InvitedAuthResult | null> {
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

  // ADR-005: under the BFF the browser cannot create a provider identity. The
  // invitee's cookie session supplies the principal; the backend acceptance
  // ceremony (setupService.acceptInvitation) then checks the JWT email matches.
  if (isBffWebSessionEnabled()) {
    const principal = await bffStatus().catch(() => null);
    return principal
      ? { userId: principal.userId, error: null }
      : { userId: null, error: BFF_INVITATION_SIGN_IN_MESSAGE };
  }

  const authenticatedInvitee = await findAuthenticatedInvitee(normalizedEmail);
  if (authenticatedInvitee) return authenticatedInvitee;

  const { data: authData, error: signUpError } = await supabase.auth.signUp({
    email: normalizedEmail,
    password: password,
    options: {
      data: {
        full_name: invitation.display_name,
        username: invitation.username,
      },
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
  // ADR-005: the BFF session adopted before acceptance is the sign-in; no provider call.
  if (isBffWebSessionEnabled()) return;
  const normalizedEmail = email.trim().toLowerCase();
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
