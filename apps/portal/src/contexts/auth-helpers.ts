/**
 * Auth helpers: signUp / signIn / signOut for AuthContext. Feature 42 FR-002:
 * outside the non-production legacy mode, no helper reaches provider Auth;
 * each dispatches to the BFF session client (lib/web-session) first.
 */

import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/auth/supabase-client";
import { RateLimiter } from "@/lib/rate-limiter";
import { prodConsole } from "@/lib/production-logger";
import {
  logLoginFailure,
  logLogout,
} from "@/lib/auth/securityAuditLogger";
import { backendApi } from "@/lib/api/backendApi";
import { purgeLegacyOfflineQueueData } from "@/lib/offline/offline-purge";
import { GENERIC_LOGIN_FAILURE } from "@/lib/auth/primary-auth-errors";
import type { TenantSetupData } from "./auth-types";
import { recordSuccessfulLogin } from "./auth-login-recording";
import { isProviderAuthForbidden, isBffSessionMode } from "@/lib/web-session/session-mode";
import { BFF_COPY, loginFailureCopy } from "@/lib/web-session/bff-session-types";
import { getBffSessionClient } from "@/lib/web-session/bff-session-client";
import { purgeLocalPrivateState } from "@/lib/web-session/local-private-state";

export async function signUpUser(
  email: string,
  password: string,
  fullName: string,
  tenantData: TenantSetupData
): Promise<{ error: Error | null }> {
  // Invitation-created accounts only; no browser provider sign-up (FR-002).
  if (isProviderAuthForbidden()) return { error: new Error(BFF_COPY.signupUnavailable) };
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
      const { data, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) return { session: null as Session | null, error: sessionError };
      if (!data.session) {
        const { error: loginErr } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (loginErr)
          return { session: null as Session | null, error: loginErr };
        const { data: data2, error: retrySessionError } = await supabase.auth.getSession();
        return { session: data2.session, error: retrySessionError };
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
  if (isProviderAuthForbidden()) {
    if (!isBffSessionMode()) return { error: new Error(BFF_COPY.disabled) };
    if (!identifier.includes("@")) return { error: new Error("Please sign in with your email address") };
    const result = await getBffSessionClient().login(identifier, password);
    return result.ok ? { error: null } : { error: new Error(loginFailureCopy(result.reason)) };
  }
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

  // Public username-to-email lookup is intentionally disabled until a
  // server-derived school context exists; otherwise it is a cross-tenant PII
  // oracle. Keep the live sign-in contract email-only and honest.
  const isEmail = identifier.includes("@");
  if (!isEmail) {
    return { error: new Error("Please sign in with your email address") };
  }

  const opaqueFailure = async (): Promise<{ error: Error }> => {
    try {
      await logLoginFailure(identifier, GENERIC_LOGIN_FAILURE);
    } catch {
      // Audit transport availability must not alter the public auth result.
    }
    return { error: new Error(GENERIC_LOGIN_FAILURE) };
  };

  let providerResult: Awaited<
    ReturnType<typeof supabase.auth.signInWithPassword>
  >;
  try {
    providerResult = await supabase.auth.signInWithPassword({
      email: identifier,
      password,
    });
  } catch {
    // Thrown SDK/transport failures can carry the same identity-sensitive
    // detail as resolved AuthApiError values, so they follow the same path.
    return opaqueFailure();
  }

  // INV-SEC-020: provider detail is diagnostic data, not public copy.
  if (providerResult.error) return opaqueFailure();

  await recordSuccessfulLogin();
  try {
    await loginRateLimiter.reset(identifierKey);
  } catch {
    // Local cleanup cannot turn an established provider session into a false
    // credential failure. The limiter naturally expires this stale entry.
  }
  return { error: null };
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
  if (isProviderAuthForbidden()) {
    await purgeLocalPrivateState({ reason: "logout", ownerUserId: null });
    return;
  }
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
  // LB-18 / R45: the legacy offline queue, sync lock and read-cache databases
  // (IndexedDB + localStorage) must not persist on a shared device. The purge
  // deletes the read-cache database too, so no separate read-store flush runs.
  await purgeLegacyOfflineQueueData();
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
  if (isProviderAuthForbidden()) {
    // BFF: revoke the exact cookie session; the client purges local state.
    if (isBffSessionMode()) {
      const outcome = await getBffSessionClient().logout();
      if (outcome === "unconfirmed") throw new Error(BFF_COPY.signOutUnconfirmed);
    } else {
      await purgeLocalPrivateState({ reason: "logout", ownerUserId: userId ?? null });
    }
    return;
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
