/**
 * Social Login Buttons — OAuth sign-in is OFF in release 1 (O-05-1, FR-016).
 *
 * The component renders nothing and has no success path: the former direct
 * `supabase.auth.signInWithOAuth` call is removed (FR-011, ADR-005: every
 * credential ceremony is NestJS-mediated). Kept as a stable export so any
 * remaining import site renders no button rather than failing to build.
 */
import type { User } from "@supabase/supabase-js";

interface SocialLoginButtonsProps {
  user: User | null;
}

export const SOCIAL_LOGIN_ENABLED = false;

export function SocialLoginButtons(_props: SocialLoginButtonsProps) {
  return null;
}
