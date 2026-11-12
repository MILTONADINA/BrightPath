/**
 * Auth Service - Abstracts Supabase auth operations
 * Part of the service layer pattern: Component → Hook → API → Service → Supabase
 */

import { supabase } from "@/lib/auth/supabase-client"; // transitional path only
import { getBffAuthAdapter } from "@/lib/bff/web-session/auth-adapter";
import { getPortalAuthUser, principalAsUser } from "@/lib/bff/web-session/principal-identity";
import { BffCeremonyUnavailableError } from "@/lib/bff/web-session/provider-ceremony";
import { isBffSessionMode } from "@/lib/bff/web-session/session-mode.config";
import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backend-api-client";

/**
 * Get the current authenticated user
 * @returns User object or null if not authenticated
 */
export async function getCurrentUser() {
  // FR-005: BFF principal (id only) in BFF mode; supabase.auth only on the transitional path.
  const { user, error } = await getPortalAuthUser();
  if (error) {
    prodConsole.error("Error getting current user:", error);
    return null;
  }
  return user;
}

/**
 * Get the current authenticated user with error handling
 * @throws Error if user is not authenticated
 */
export async function requireCurrentUser() {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("User not authenticated");
  }
  return user;
}

/**
 * Get the current session
 */
export async function getCurrentSession() {
  // FR-005: the browser holds no provider session in BFF mode.
  if (isBffSessionMode()) return null;
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    prodConsole.error("Error getting session:", error);
    return null;
  }
  return session;
}

/**
 * Sign up a new user with email and password
 */
export async function signUp(params: {
  email: string;
  password: string;
  options?: {
    data?: Record<string, unknown>;
    emailRedirectTo?: string;
  };
}) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError("signup");
  const { data, error } = await supabase.auth.signUp({
    email: params.email,
    password: params.password,
    options: params.options,
  });
  if (error) {
    throw error;
  }
  return data;
}

/**
 * Sign up with phone number (for OTP-based signup)
 * Creates user with email (can be temp) and phone metadata
 */
export async function signUpWithPhone(params: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  phoneVerified?: boolean;
}) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError("signup");
  const { data, error } = await supabase.auth.signUp({
    email: params.email,
    password: params.password,
    options: {
      data: {
        full_name: params.fullName,
        phone: params.phone,
        phone_verified: params.phoneVerified ?? false,
      },
    },
  });
  if (error) {
    throw error;
  }
  return data;
}

/**
 * Update user password
 */
export async function updatePassword(newPassword: string) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError("password-update");
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error) {
    throw error;
  }
  return data;
}

/** Verify the existing credential before changing an authenticated user's password. */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
) {
  if (!currentPassword) {
    throw new Error("Current password is required");
  }
  // No BFF password-change ceremony exists yet; never verify via the provider.
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError("password-update");

  const user = await requireCurrentUser();
  if (!user.email) {
    throw new Error("Password changes require an email account");
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });
  if (error) throw error;
  if (!data.user || data.user.id !== user.id) {
    throw new Error("Reauthentication identity mismatch");
  }

  // signInWithPassword can rotate the Supabase session. Keep the new session
  // visible in device inventory, but do not make telemetry availability a
  // prerequisite for a credential change that already passed reauthentication.
  try {
    await backendApi.post("/auth/session/login");
  } catch (trackingError) {
    prodConsole.warn("Password reauthentication session tracking skipped", trackingError);
  }

  return updatePassword(newPassword);
}

/**
 * Sign in with OAuth provider (Google, Microsoft, etc.)
 */
export async function signInWithOAuth(
  provider: "google" | "azure",
  options?: { redirectTo?: string }
) {
  if (isBffSessionMode()) throw new BffCeremonyUnavailableError("oauth");
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: options?.redirectTo || `${window.location.origin}/auth/callback`,
      skipBrowserRedirect: false,
    },
  });
  if (error) {
    throw error;
  }
  return data;
}

/**
 * Refresh the current session
 */
export async function refreshSession() {
  if (isBffSessionMode()) {
    // Rotates the opaque cookie session; no provider token reaches the browser.
    const principal = await getBffAuthAdapter().refresh();
    return { user: principalAsUser(principal), session: null };
  }
  const { data, error } = await supabase.auth.refreshSession();
  if (error) {
    throw error;
  }
  return data;
}

