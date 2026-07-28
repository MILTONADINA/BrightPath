import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import {
  getRedeemableInvitationEmail,
  USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
} from "@/lib/invitations/invitationEmail";
import { setupSchema } from "./acceptInvitationSchema";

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

/**
 * Sign the new user up via Supabase auth.
 * Returns the auth user id on success, or an error message on failure.
 */
export async function signUpInvitedUser(
  invitation: InvitationForSignup,
  password: string
): Promise<{ userId: string | null; error: string | null }> {
  const email = getRedeemableInvitationEmail(invitation.email);
  if (!email) {
    return {
      userId: null,
      error: USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE,
    };
  }

  const { data: authData, error: signUpError } = await supabase.auth.signUp({
    email,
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
      return {
        userId: null,
        error: "This email is already registered. Please sign in instead.",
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
  await supabase.auth.signInWithPassword({ email, password });
}
