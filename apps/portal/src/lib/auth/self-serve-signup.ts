/**
 * V1 has no self-serve tenant sign-up: the platform operator provisions the
 * tenant and bootstrap owner (FIRST_SCHOOL_PORTAL_V1.md, BP-TENANT-PROVISION-001).
 * Under the BFF session transport (ADR-005) every sign-up path must therefore
 * refuse before it reaches the provider. The legacy Supabase path is kept only
 * when the BFF is disabled.
 */
import { isBffWebSessionEnabled } from "@/lib/auth/bff-web-session";

export const SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE =
  "Accounts are created by the school's administrator or by BrightPath. If you already have an account, sign in.";

export function isSelfServeSignupDisabled(): boolean {
  return isBffWebSessionEnabled();
}

export function selfServeSignupUnavailableError(): Error {
  return new Error(SELF_SERVE_SIGNUP_UNAVAILABLE_MESSAGE);
}
