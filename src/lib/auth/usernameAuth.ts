/**
 * Username Authentication Service
 * Phase 1: Username + Temp Password + Dual Login Support
 */

import { supabase } from "@/integrations/supabase/client"; // Auth utility - legitimate use

// MINOR-003 FIX: Extract magic number to named constant
const REAUTH_THRESHOLD_MINUTES = 15;

export interface UsernameValidation {
  valid: boolean;
  error?: string;
  canonical?: string;
}

export interface UserIdentity {
  id: string;
  user_id: string;
  username: string;
  canonical_username: string;
  last_reauth_at: string | null;
  created_at: string;
}

/**
 * Validate username format and availability
 */
export async function validateUsername(
  username: string
): Promise<UsernameValidation> {
  try {
    const { data, error } = await (supabase as Record<string, unknown>).rpc(
      "validate_username",
      { p_username: username }
    );

    if (error) throw error;
    return data as UsernameValidation;
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Username validation error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to validate username";
    return {
      valid: false,
      error: message,
    };
  }
}

/**
 * Check if username exists
 */
export async function usernameExists(username: string): Promise<boolean> {
  try {
    const { data, error } = await (supabase as Record<string, unknown>).rpc(
      "username_exists",
      { p_username: username }
    );

    if (error) throw error;
    return data as boolean;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Username check error:", error);
    return false;
  }
}

/**
 * Get user identity by user ID
 */
export async function getUserIdentity(
  userId: string
): Promise<UserIdentity | null> {
  try {
    const { data, error } = await supabase
      .from("user_identity")
      .select(
        "id, user_id, canonical_username, username, created_at, last_reauth_at"
      )
      .eq("user_id", userId)
      .maybeSingle();

    if (error) throw error;
    return data as UserIdentity | null;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Get user identity error:", error);
    return null;
  }
}

/**
 * Get user identity by username (canonical lookup)
 */
export async function getUserIdentityByUsername(
  username: string
): Promise<UserIdentity | null> {
  try {
    const { data, error } = await supabase
      .from("user_identity")
      .select(
        "id, user_id, canonical_username, username, created_at, last_reauth_at"
      )
      .eq("canonical_username", username.toLowerCase())
      .maybeSingle();

    if (error) throw error;
    return data as UserIdentity | null;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Get user identity by username error:", error);
    return null;
  }
}

/**
 * Create or update username for existing user
 */
export async function setUsername(
  userId: string,
  username: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate first
    const validation = await validateUsername(username);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const { error } = await supabase.from("user_identity").upsert({
      user_id: userId,
      username,
      canonical_username: username.toLowerCase(),
    });

    if (error) throw error;
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Set username error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to set username";
    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Update last re-auth timestamp
 */
export async function updateLastReauth(userId: string): Promise<void> {
  try {
    await supabase
      .from("user_identity")
      .update({ last_reauth_at: new Date().toISOString() })
      .eq("user_id", userId);
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Update reauth error:", error);
  }
}

/**
 * Check if re-auth is required
 */
export async function isReauthRequired(userId: string): Promise<boolean> {
  try {
    const identity = await getUserIdentity(userId);
    if (!identity || !identity.last_reauth_at) return true;

    const lastReauth = new Date(identity.last_reauth_at);
    const now = new Date();
    const diffMinutes = (now.getTime() - lastReauth.getTime()) / (1000 * 60);

    // MINOR-003 FIX: Use named constant instead of magic number
    return diffMinutes > REAUTH_THRESHOLD_MINUTES;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Check reauth required error:", error);
    return true; // Fail safe: require reauth on error
  }
}

/**
 * Login with username or email
 * Supports dual login: username OR email
 */
export async function loginWithUsernameOrEmail(
  identifier: string,
  password: string
): Promise<{
  success: boolean;
  error?: string;
  requiresPasswordChange?: boolean;
}> {
  try {
    // Check if identifier is an email (contains @) or username
    const isEmail = identifier.includes("@");

    let email = identifier;

    // If username, look up the associated email from profiles
    if (!isEmail) {
      const identity = await getUserIdentityByUsername(identifier);
      if (!identity) {
        return { success: false, error: "Invalid username or password" };
      }

      // CRITICAL-002 PARTIAL FIX: Note on tenant isolation
      // WARNING: Username lookups are NOT tenant-scoped. This assumes usernames are globally unique.
      // For proper multi-tenant isolation, either:
      // 1. Add tenant_id to user_identity table and filter by it
      // 2. Add UNIQUE constraint on canonical_username to ensure global uniqueness
      // 3. Implement RLS policies on user_identity table
      // Current implementation may allow cross-tenant access if usernames collide.

      // Get email from profiles
      const { data: profile } = await supabase
        .from("profiles")
        .select("email")
        .eq("id", identity.user_id)
        .single();

      if (!profile?.email) {
        return { success: false, error: "Account not properly configured" };
      }

      email = profile.email;
    }

    // Attempt login with email
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      return { success: false, error: error.message };
    }

    if (!data.user) {
      return { success: false, error: "Login failed" };
    }

    // Update last reauth
    await updateLastReauth(data.user.id);

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Login error:", error);
    return {
      success: false,
      error:
        (error instanceof Error ? error.message : String(error)) ||
        "Login failed",
    };
  }
}
