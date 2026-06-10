/**
 * Auth helpers — extracted signUp / signIn / signOut implementations
 * for AuthContext. Keeps the provider component lean.
 */

import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { RateLimiter } from "@/lib/rate-limiter";
import { prodConsole } from "@/lib/production-logger";
import {
  logLoginSuccess,
  logLoginFailure,
  logLogout,
} from "@/lib/auth/securityAuditLogger";
import { backendApi } from "@/lib/api/backendApi";
import type { TenantSetupData } from "./auth-types";

export async function signUpUser(
  email: string,
  password: string,
  fullName: string,
  tenantData: TenantSetupData
): Promise<{ error: Error | null }> {
  try {
    // Sign up user
    const { data: _authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });

    // If already registered, try logging in to proceed with setup
    if (authError) {
      const msg = authError.message?.toLowerCase() || "";
      const status =
        "status" in authError && typeof authError.status === "number"
          ? authError.status
          : null;
      if (msg.includes("already") || status === 422) {
        const { error: loginErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (loginErr) return { error: new Error(authError.message) };
      } else {
        return { error: new Error(authError.message) };
      }
    }

    // Ensure we have a session before initializing (RPC requires auth)
    const getOrCreateSession = async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) {
        const { error: loginErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (loginErr)
          return { session: null as Session | null, error: loginErr };
        const { data: data2 } = await supabase.auth.getSession();
        return { session: data2.session, error: null };
      }
      return { session: data.session, error: null };
    };

    const { session: activeSession, error: sessionError } =
      await getOrCreateSession();
    if (sessionError || !activeSession) {
      return {
        error: sessionError
          ? new Error(sessionError.message)
          : new Error("Failed to create session after signup"),
      };
    }

    // Initialize tenant, school, profile, admin role (idempotent)
    try {
      await backendApi.post("/organization/initialize", {
        schoolName: tenantData.schoolName,
        countryCode: tenantData.countryCode,
        currency: tenantData.currency,
        schoolType: tenantData.schoolType,
        email: email,
        principalName: fullName,
      });
    } catch (err: unknown) {
      prodConsole.error("[AuthContext] Organization initialization failed:", err);
      const errorMsg = err instanceof Error ? err.message : (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Unknown error';
      return { error: new Error(errorMsg) };
    }

    return { error: null };
  } catch (error) {
    return {
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

export async function signInUser(
  identifier: string,
  password: string,
  loginRateLimiter: RateLimiter
): Promise<{ error: Error | null }> {
  const identifierKey = identifier.toLowerCase();

  // Check rate limit
  const rateLimitResult = await loginRateLimiter.isAllowed(identifierKey);
  if (!rateLimitResult.allowed) {
    return {
      error: new Error(
        "Too many login attempts. Please try again in 15 minutes."
      ),
    };
  }

  // Check if identifier is email or username
  const isEmail = identifier.includes("@");
  let email = identifier;

  // If username, look up email via backend API
  if (!isEmail) {
    try {
      const { data: resolved } = await backendApi.get<{ email: string }>(
        `/auth/resolve-username/${encodeURIComponent(identifier.toLowerCase())}`
      );

      if (resolved?.email) {
        email = resolved.email;
      }
    } catch {
      prodConsole.debug("Username lookup skipped");
    }
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (!error) {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        // Removed: POST /auth/update-reauth-timestamp had no backend route and
        // no profiles column to persist a re-auth timestamp (it 404'd into a
        // swallowed catch on every login). Supabase already tracks last_sign_in
        // on the auth user; reintroduce only if a profiles.last_reauth column is
        // added via migration and a consumer needs it.

        // Log successful login
        await logLoginSuccess(user.id);
      }
    } catch {
      prodConsole.debug("Post-login update skipped");
    }

    // Reset rate limit on successful login
    await loginRateLimiter.reset(identifierKey);
  } else {
    // Log failed login attempt
    await logLoginFailure(identifier, error.message);
  }

  return { error: error ? new Error(error.message) : null };
}

/**
 * Remove per-user sessionStorage entries that must not survive logout:
 * the `authContext_roles_<userId>` caches (user id + role disclosure,
 * stale-roles window) and the analytics session id (cross-user
 * analytics correlation). Swept by prefix so every user's keys go.
 */
function clearSessionStorageCaches(): void {
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key?.startsWith("authContext_roles_")) {
        sessionStorage.removeItem(key);
      }
    }
    sessionStorage.removeItem("analytics_session_id");
  } catch (error) {
    prodConsole.error("Error clearing sessionStorage caches:", error);
  }
}

export async function signOutUser(userId: string | null | undefined): Promise<void> {
  // Log logout before signing out
  if (userId) {
    await logLogout(userId, "User initiated logout");
  }

  // Clear CSRF token
  const { clearCSRFToken } = await import("@/lib/csrf");
  await clearCSRFToken();

  // Flush the offline mutation queue (IndexedDB) so queued tenant payloads
  // are not readable — or replayed — after this account signs out.
  try {
    const { offlineQueue } = await import("@/lib/offline/offlineQueue");
    await offlineQueue.clearAll();
  } catch (error) {
    prodConsole.error("Error clearing offline queue:", error);
  }

  // Clear per-user sessionStorage caches (roles cache + analytics session id)
  clearSessionStorageCaches();

  // Sign out from Supabase
  try {
    await supabase.auth.signOut();
  } catch (error) {
    prodConsole.error("Error signing out:", error);
  }
}
