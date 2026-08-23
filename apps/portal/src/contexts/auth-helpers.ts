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

        // Record the login server-side: POST /auth/session/login writes the
        // login_attempts row (anchors the failed-login lockout window) AND the
        // SG-2 'auth' security_audit_events row, derived from the JWT. This
        // self-service route is open to every role, unlike logLoginSuccess()
        // which posts to the admin-gated /security/events and 403'd for
        // non-admins (so the audit was dead for most users).
        try {
          await backendApi.post("/auth/session/login");
        } catch (recordErr) {
          // Best-effort: a logging failure must never block sign-in. Fall back
          // to the legacy audit logger so admins still get an event row.
          prodConsole.debug("Login audit record skipped", recordErr);
          await logLoginSuccess(user.id);
        }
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

/**
 * Flush ALL client-side session data that must not survive a sign-out, via
 * EVERY sign-out vector (UI logout, forced suspended/archived, server token
 * revocation, cross-tab). Exported + invoked from the SIGNED_OUT auth event so
 * it runs even when signOutUser() is bypassed (audit F-026). Clears:
 *  - the React Query in-memory cache (any tenant data fetched this session)
 *  - impersonation_* sessionStorage (so a stale impersonation can't leak into
 *    the next user in the same tab)
 *  - authContext_roles_* + analytics session id (sessionStorage)
 *  - session_* secureStorage (8h-TTL per-tab state) and plaintext
 *    onboarding_draft_<user>_<persona> localStorage drafts (audit F-074)
 *  - the offline mutation queue (queued tenant payloads) + CSRF token
 */
export async function flushClientSessionData(): Promise<void> {
  clearSessionStorageCaches();
  // React Query in-memory cache — previously purged only on the UI logout
  // button (AuthContext.signOut), so forced/cross-tab/server sign-outs left a
  // prior user's tenant data in the cache on a shared device.
  try {
    const { queryClient } = await import("@/lib/queryClient");
    queryClient.clear();
  } catch (error) {
    prodConsole.error("Error clearing query cache:", error);
  }
  // Impersonation session state (sessionStorage) — must not survive sign-out.
  try {
    sessionStorage.removeItem("impersonation_token");
    sessionStorage.removeItem("impersonation_session_id");
    sessionStorage.removeItem("original_user_id");
  } catch (error) {
    prodConsole.error("Error clearing impersonation state:", error);
  }
  // session_* (secureStorage) + onboarding_draft_* (plaintext localStorage)
  try {
    const { secureStorage } = await import("@/lib/secure-storage");
    await secureStorage.clear("session_");
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key?.startsWith("onboarding_draft_")) {
        localStorage.removeItem(key);
      }
    }
  } catch (error) {
    prodConsole.error("Error clearing per-session storage:", error);
  }
  // Offline mutation queue (IndexedDB) — queued tenant payloads must not persist
  try {
    const { offlineQueue } = await import("@/lib/offline/offlineQueue");
    await offlineQueue.clearAll();
  } catch (error) {
    prodConsole.error("Error clearing offline queue:", error);
  }
  // Offline READ stores (IndexedDB: students/grades/invoices/attendance/messages)
  // — R45: logout cleared the query cache + mutation queue but left the cached
  // read stores intact, leaving the prior tenant's PII at rest on a shared device
  // (recoverable via devtools; a stale single-item read could also surface it).
  try {
    const { offlineStorage } = await import("@/lib/offline/offlineStorage");
    await offlineStorage.clearAll();
  } catch (error) {
    prodConsole.error("Error clearing offline read stores:", error);
  }
  // CSRF token
  try {
    const { clearCSRFToken } = await import("@/lib/csrf");
    await clearCSRFToken();
  } catch (error) {
    prodConsole.error("Error clearing CSRF token:", error);
  }
}

export async function signOutUser(userId: string | null | undefined): Promise<void> {
  // Log logout before signing out
  if (userId) {
    await logLogout(userId, "User initiated logout");
  }

  // supabase-js resolves auth failures in `{ error }`; it does not throw them.
  // If global revocation is unavailable, explicitly clear the browser session
  // with a local sign-out. Do not report success while a local session remains.
  const { error: globalError } = await supabase.auth.signOut();
  if (globalError) {
    prodConsole.error("Global sign-out failed; clearing the local session:", globalError);
    const { error: localError } = await supabase.auth.signOut({ scope: "local" });
    if (localError) {
      prodConsole.error("Local sign-out failed:", localError);
      throw new Error(localError.message || "Unable to clear the local session");
    }
  }

  // Flush only after Supabase confirms that this browser no longer holds an
  // authenticated session. The SIGNED_OUT event also covers forced/cross-tab
  // sign-outs, so this remains idempotent.
  await flushClientSessionData();
}
