/**
 * Auth helpers — signUp / signIn / signOut implementations for AuthContext.
 *
 * FR-011 (ADR-005): sign-in and sign-out are mediated by the NestJS BFF via
 * the web-session client. The browser never receives a provider token, and no
 * direct Supabase Auth call remains here. Self-service sign-up is not offered
 * (OWNER-IDENTITY-001): signUpUser always refuses without contacting anyone.
 */

import { prodConsole } from "@/lib/production-logger";
import { logLoginFailure, logLogout } from "@/lib/auth/securityAuditLogger";
import { purgeLegacyOfflineQueueData } from "@/lib/offline/offline-purge";
import { purgeJourneyStores } from "@/lib/offline/pwa-journey-partitions";
import { purgeCustodyDrafts } from "@/lib/offline/portal-offline-custody";
import { principalScopeReset } from "@/store/principal-scope";
import { GENERIC_LOGIN_FAILURE } from "@/lib/auth/primary-auth-errors";
import {
  WebSessionError,
  webSessionLogin,
  webSessionLogout,
} from "@/lib/api/auth/web-session";
import type { TenantSetupData } from "./auth-types";
import { rememberSignInEmail } from "./web-session-user";

/** Self-service sign-up is disabled in release 1 (OWNER-IDENTITY-001). */
export const SIGNUP_DISABLED_MESSAGE =
  "Self-service sign-up is not available. Ask your school administrator for an invitation.";

export async function signUpUser(
  _email: string,
  _password: string,
  _fullName: string,
  _tenantData: TenantSetupData,
): Promise<{ error: Error | null }> {
  return { error: new Error(SIGNUP_DISABLED_MESSAGE) };
}

/** Message for an unavailable provider/BFF: still reveals nothing about the account. */
export const LOGIN_UNAVAILABLE =
  "Sign-in is temporarily unavailable. Please try again shortly.";

export async function signInUser(
  identifier: string,
  password: string,
): Promise<{ error: Error | null }> {
  // Public username-to-email lookup stays disabled (cross-tenant PII oracle).
  if (!identifier.includes("@")) {
    return { error: new Error("Please sign in with your email address") };
  }
  try {
    // Credentials pass to NestJS exactly as typed: no trim or normalisation.
    await webSessionLogin(identifier, password);
    rememberSignInEmail(identifier);
    return { error: null };
  } catch (error) {
    // INV-SEC-020 / FR-002: denial and throttling share ONE generic message.
    if (error instanceof WebSessionError && error.failure === "unavailable") {
      return { error: new Error(LOGIN_UNAVAILABLE) };
    }
    // Denial stays one generic message. Audit the stable text only — never the
    // provider diagnostic (it can carry an account id).
    try {
      await logLoginFailure(identifier, GENERIC_LOGIN_FAILURE);
    } catch {
      /* the audit transport must not change the sign-in result */
    }
    return { error: new Error(GENERIC_LOGIN_FAILURE) };
  }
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

/** Per-session localStorage keys, including entries no current code writes. */
const PER_SESSION_LOCAL_PREFIXES = ["onboarding_draft_", "session_", "rate_limit_"];

function isPerSessionLocalKey(key: string): boolean {
  return key === "csrf_token" || PER_SESSION_LOCAL_PREFIXES.some((prefix) => key.startsWith(prefix));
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
 *  - plaintext onboarding_draft_<user>_<persona> localStorage drafts (audit
 *    F-074) and the retired session_*, rate_limit_* and csrf_token entries
 *    the removed bundle-key "encrypted" storage once wrote (gate [75])
 *  - the offline mutation queue (queued tenant payloads)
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
  // FR-015: in-memory Redux slices (offline queue, notifications) are per principal.
  try {
    const { store } = await import("@/store");
    store.dispatch(principalScopeReset());
  } catch (error) {
    prodConsole.error("Error clearing in-memory store state:", error);
  }
  // Impersonation session state (sessionStorage) — must not survive sign-out.
  try {
    sessionStorage.removeItem("impersonation_token");
    sessionStorage.removeItem("impersonation_session_id");
    sessionStorage.removeItem("original_user_id");
  } catch (error) {
    prodConsole.error("Error clearing impersonation state:", error);
  }
  // onboarding_draft_* plus the retired encrypted-storage entries
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key && isPerSessionLocalKey(key)) {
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
  // Feature 27 FR-007: approved local drafts never outlive the session.
  purgeCustodyDrafts();
  // Feature 27 FR-009: admitted PWA journey stores are purged on sign-out.
  await purgeJourneyStores("sign_out");
}

export async function signOutUser(userId: string | null | undefined): Promise<void> {
  if (userId) {
    await logLogout(userId, "User initiated logout");
  }
  try {
    // The BFF revokes the server session and clears the HttpOnly cookie.
    await webSessionLogout();
  } catch (error) {
    // The in-memory CSRF value is already forgotten; report, never claim
    // success silently. Local data is still flushed below.
    prodConsole.error("Web-session logout failed:", error);
    await flushClientSessionData();
    throw error instanceof Error ? error : new Error("Unable to sign out");
  }
  await flushClientSessionData();
}
