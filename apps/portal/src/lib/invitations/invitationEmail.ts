import { z } from "zod";

export const INVITATION_EMAIL_REQUIRED_MESSAGE =
  "A valid email is required so the user can activate this invitation.";

export const USERNAME_ONLY_INVITATION_UNAVAILABLE_MESSAGE =
  "This invitation has no usable email address, so account setup cannot be completed. Ask your school administrator to issue a new invitation with an email address.";

export const redeemableInvitationEmailSchema = z
  .string()
  .trim()
  .min(1, INVITATION_EMAIL_REQUIRED_MESSAGE)
  .email("Valid email required");

/**
 * Supabase password signup needs a real email credential. Until the backend
 * creates username-only auth identities itself, never send a missing or invalid
 * invitation email to auth-js (a present-but-null email key becomes a 422).
 */
export function getRedeemableInvitationEmail(
  email: string | null | undefined,
): string | null {
  const result = redeemableInvitationEmailSchema.safeParse(email);
  return result.success ? result.data : null;
}
