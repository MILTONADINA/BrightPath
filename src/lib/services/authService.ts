/**
 * Auth Service - Abstracts Supabase auth operations
 * Part of the service layer pattern: Component → Hook → API → Service → Supabase
 */

import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";

/**
 * Get the current authenticated user
 * @returns User object or null if not authenticated
 */
export async function getCurrentUser() {
  const { data: { user }, error } = await supabase.auth.getUser();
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
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    prodConsole.error("Error getting session:", error);
    return null;
  }
  return session;
}

/**
 * Sign out the current user
 */
export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw error;
  }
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


