/**
 * Username Authentication Service - Backend-First Architecture
 * Phase 1: Username + Temp Password + Dual Login Support
 */

import { supabase } from "@/lib/auth/supabase-client"; // Only for auth operations
import { backendApi } from "@/lib/api/backendApi";
import { GENERIC_LOGIN_FAILURE } from "@/lib/auth/primary-auth-errors";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { passwordLogin } from "@/contexts/password-login";
import { recordSuccessfulLogin } from "@/contexts/auth-login-recording";

export { GENERIC_LOGIN_FAILURE } from "@/lib/auth/primary-auth-errors";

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
  // INV-TRUTH-001: preserve a successful `null` (not found), but let an HTTP
  // failure reject so consumers cannot mistake an outage for a missing identity.
  const { data } = await backendApi.get<UserIdentity | null>(`/auth/identity/${userId}`);
  return data;
}

/**
 * Get user identity by username (canonical lookup)
 */
export async function getUserIdentityByUsername(
  username: string
): Promise<UserIdentity | null> {
  // INV-TRUTH-001: only a successful null response means no matching username.
  const { data } = await backendApi.get<UserIdentity | null>('/auth/identity/by-username', {
    params: { username: username.toLowerCase() }
  });
  return data;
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
 * Web-session sign-in (INV-SEC-028), the same exchange AuthContext.signIn
 * uses: credential failures stay identity-opaque (INV-SEC-020), throttled and
 * unavailable outcomes keep their own user-safe copy, and the canonical
 * login record goes through the cookie-authenticated backend route.
 */
async function webSessionLogin(
  email: string,
  password: string,
): Promise<{ success: boolean; error?: string }> {
  const failure = await passwordLogin(email, password);
  if (failure === "invalid") return { success: false, error: GENERIC_LOGIN_FAILURE };
  if (failure) return { success: false, error: failure.message };
  await recordSuccessfulLogin();
  return { success: true };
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

    const email = identifier;

    // Public username -> email resolution leaks account PII across tenants.
    // Until sign-in has a server-derived school context, accept email only.
    if (!isEmail) {
      void tenantId;
      return { success: false, error: "Please sign in with your email address" };
    }

    // INV-SEC-028: the /auth screen's sign-in. In web-session mode the backend
    // exchanges the credential and only the HttpOnly cookie plus the
    // allowlisted principal come back; the browser provider client is never
    // asked (it would refuse) and no provider user is looked up here.
    if (isBffWebSessionMode()) return webSessionLogin(email, password);

    // Attempt login with email (Supabase Auth - appropriate use)
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      // INV-SEC-020: provider detail is diagnostic data, not public copy.
      // Returning `error.message` verbatim lets a provider's "user not found"
      // wording turn the primary login form into an account-existence oracle.
      return { success: false, error: GENERIC_LOGIN_FAILURE };
    }

    if (!data.user) {
      return { success: false, error: GENERIC_LOGIN_FAILURE };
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
  } catch {
    return {
      success: false,
      // Thrown SDK/Auth errors can carry the same identity-sensitive detail as
      // resolved AuthApiError values. Do not send that pre-authentication
      // detail to the browser console or client-side telemetry either.
      error: GENERIC_LOGIN_FAILURE,
    };
  }
}
