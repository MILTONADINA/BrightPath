/**
 * Username Authentication Service - Backend-First Architecture
 * Phase 1: Username + Temp Password + Dual Login Support
 */

import { supabase } from "@/integrations/supabase/client"; // Only for auth operations
import { backendApi } from "@/lib/api/backendApi";

// MINOR-003 FIX: Extract magic number to named constant
const REAUTH_THRESHOLD_MINUTES = 15;

export interface UsernameValidation {
  valid: boolean;
  available: boolean;
  error?: string | null;
  canonical?: string;
}

export interface UserIdentity {
  id: string;
  user_id: string;
  username: string;
  canonical_username: string;
  last_reauth_at: string | null;
  created_at: string;
  tenant_id: string | null;
}

/**
 * Validate username format and availability
 */
export async function validateUsername(
  username: string,
  tenantId: string
): Promise<UsernameValidation> {
  try {
    const { data } = await backendApi.post<UsernameValidation>('/auth/username/validate', {
      username,
      tenantId
    });
    return data ?? { valid: false, available: false, error: 'No response' };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error("Username validation error:", error);
    const message =
      error instanceof Error ? error.message : "Failed to validate username";
    return {
      valid: false,
      available: false,
      error: message,
    };
  }
}

/**
 * Check if username exists
 */
export async function usernameExists(username: string, tenantId: string): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ exists: boolean }>('/auth/username/exists', {
      params: { username, tenantId }
    });
    return data?.exists ?? false;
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
    const { data } = await backendApi.get<UserIdentity | null>(`/auth/identity/${userId}`);
    return data;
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
    const { data } = await backendApi.get<UserIdentity | null>('/auth/identity/by-username', {
      params: { username: username.toLowerCase() }
    });
    return data;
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
  username: string,
  tenantId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    // Validate first
    const validation = await validateUsername(username, tenantId);
    // A duplicate is format-valid but still cannot be saved; treating `valid`
    // as the whole result lets a known collision proceed to a doomed write.
    if (!validation.valid || !validation.available) {
      return {
        success: false,
        error: validation.error ?? "Username is unavailable",
      };
    }

    await backendApi.post('/auth/identity/set-username', {
      userId,
      username,
      canonicalUsername: username.toLowerCase(),
      tenantId,
    });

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
    await backendApi.post(`/auth/identity/${userId}/reauth`);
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
  password: string,
  tenantId?: string
): Promise<{
  success: boolean;
  error?: string;
  requiresPasswordChange?: boolean;
}> {
  try {
    // Check if identifier is an email (contains @) or username
    const isEmail = identifier.includes("@");

    let email = identifier;

    // If username, look up the associated email via backend
    if (!isEmail) {
      const { data: lookupResult } = await backendApi.post<{ email?: string; error?: string }>(
        '/auth/username/lookup-email',
        { username: identifier.toLowerCase(), tenantId }
      );

      if (!lookupResult?.email) {
        return { success: false, error: lookupResult?.error || "Invalid username or password" };
      }

      email = lookupResult.email;
    }

    // Attempt login with email (Supabase Auth - appropriate use)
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

    // Register the authenticated session for the session inventory/revocation
    // controls. Tracking is deliberately best-effort: Supabase authentication
    // has already succeeded, so an audit-service failure must not reject login.
    try {
      await backendApi.post('/auth/session/login');
    } catch (trackingError) {
      const { prodConsole } = await import("@/lib/production-logger");
      prodConsole.warn("Login session tracking skipped:", trackingError);
    }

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
