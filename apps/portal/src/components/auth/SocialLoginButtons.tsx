/**
 * Social Login Buttons - retired by feature 42 FR-002 / OWNER-IDENTITY-001.
 *
 * Browser OAuth (`supabase.auth.signInWithOAuth`) is direct provider Auth,
 * which ADR-005 forbids for the portal, and the owner decision keeps OAuth,
 * passkey, magic-link and OTP sign-in off. The component therefore renders
 * nothing in every mode and imports no provider client. It is kept only so
 * existing imports compile; the sign-in page no longer renders it.
 */
import type { User } from "@supabase/supabase-js";

interface SocialLoginButtonsProps {
  user: User | null;
}

export function SocialLoginButtons(_props: SocialLoginButtonsProps): null {
  return null;
}
