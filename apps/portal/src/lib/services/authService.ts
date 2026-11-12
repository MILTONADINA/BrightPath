/**
 * Auth Service (service layer) — FR-011 (ADR-005).
 *
 * The browser holds no provider session: every credential operation goes
 * through the NestJS BFF web-session client. Self-service and phone sign-up
 * (OWNER-IDENTITY-001), OAuth (O-05-1) and browser-side password writes are
 * disabled and have no success path.
 */
import type { Session } from "@supabase/supabase-js";
import { webSessionRefresh } from "@/lib/api/auth/web-session";
import { AUTH_OPERATION_DISABLED, getUser } from "@/lib/auth/authService";

function disabled(): never {
  throw new Error(AUTH_OPERATION_DISABLED);
}

/** Current principal as a User shape, or null when signed out. */
export async function getCurrentUser() {
  try {
    return await getUser();
  } catch {
    return null;
  }
}

export async function requireCurrentUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("User not authenticated");
  }
  return user;
}

/** There is never a provider session in the browser. */
export async function getCurrentSession(): Promise<Session | null> {
  return null;
}

export async function signUp(_params: {
  email: string;
  password: string;
  options?: { data?: Record<string, unknown>; emailRedirectTo?: string };
}): Promise<never> {
  return disabled();
}

export async function signUpWithPhone(_params: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  phoneVerified?: boolean;
}): Promise<never> {
  return disabled();
}

/** Password changes happen only through a recovery/setup link (FR-003). */
export async function updatePassword(_newPassword: string): Promise<never> {
  return disabled();
}

/**
 * Authenticated password change has no NestJS-mediated route in this feature
 * (owned by BP-SESSION-ELEVATE-001 elsewhere); denied rather than invented.
 */
export async function changePassword(
  _currentPassword: string,
  _newPassword: string,
): Promise<never> {
  return disabled();
}

export async function signInWithOAuth(
  _provider: "google" | "azure",
  _options?: { redirectTo?: string },
): Promise<never> {
  return disabled();
}

/** Rotates the BFF session handle; resolves with no token. */
export async function refreshSession(): Promise<{ session: null }> {
  await webSessionRefresh();
  return { session: null };
}
