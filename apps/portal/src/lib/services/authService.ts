/**
 * Auth Service - Abstracts Supabase auth operations
 * Part of the service layer pattern: Component → Hook → API → Service → Supabase
 */

import { supabase } from "@/lib/auth/supabase-client";
import { getAuthenticatedUser } from "@/lib/auth/bff-identity";
import { isSelfServeSignupDisabled, selfServeSignupUnavailableError } from "@/lib/auth/self-serve-signup";
import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backend-api-client";

/**
 * Get the current authenticated user
 * @returns User object or null if not authenticated
 */
export async function getCurrentUser() {
  try {
    return await getAuthenticatedUser();
  } catch (error) {
    prodConsole.error("Error getting current user:", error);
    return null;
  }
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
  // V1 has no self-serve sign-up under the BFF (BP-TENANT-PROVISION-001).
  if (isSelfServeSignupDisabled()) throw selfServeSignupUnavailableError();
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
  // V1 has no self-serve sign-up under the BFF (BP-TENANT-PROVISION-001).
  if (isSelfServeSignupDisabled()) throw selfServeSignupUnavailableError();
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
  const { data, error } = await supabase.auth.refreshSession();
  if (error) {
    throw error;
  }
  return data;
}

