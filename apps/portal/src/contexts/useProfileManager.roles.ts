import { supabase } from "@/lib/auth/supabase-client";
import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import { isBffWebSessionMode } from "@/lib/auth/web-session/mode";
import { getWebSessionStore } from "@/lib/auth/web-session/store";
import { normalizeRoles } from "./auth-utils";
import type { UserRole } from "./auth-types";

// Client role cache freshness. Kept short so a role change (e.g. an admin
// demoting the current user) is reflected in the RBAC UI within this window
// even if no explicit invalidation fired. The backend enforces RBAC on every
// request regardless — this cache is a UI convenience only (audit LOW-15).
const ROLES_CACHE_TTL_MS = 2 * 60 * 1000;
const AUTHORITY_VERSION_PATTERN = /^v1:[0-9a-f]{64}$/;

interface RolesCacheEntry {
  roles: unknown;
  timestamp: number;
  authorityVersion?: unknown;
}

interface RolesFetchOptions {
  bypassCache?: boolean;
  requireAuthorityVersion?: boolean;
}

interface RolesFetchResult {
  data: UserRole[];
  error: Error | null;
  authorityVersion: string | null;
}

function parseAuthorityVersion(value: unknown): string | null {
  return typeof value === 'string' && AUTHORITY_VERSION_PATTERN.test(value)
    ? value
    : null;
}

/**
 * Invalidate the cached roles for a user (or all users when no id is given).
 * Call this after a role-mutation so the change is reflected immediately rather
 * than after the TTL elapses.
 */
export function clearRolesCache(userId?: string): void {
  try {
    if (userId) {
      sessionStorage.removeItem(`authContext_roles_${userId}`);
      return;
    }
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith("authContext_roles_")) sessionStorage.removeItem(k);
    }
  } catch {
    /* sessionStorage unavailable — non-fatal */
  }
}

/**
 * Fetches user roles from the backend API with retry logic and caching.
 *
 * Extracted from useProfileManager.ts to keep that file under the portal
 * 300-line god-file limit (audit F-034).
 */
export async function fetchRolesWithRetry(
  userId: string,
  accessToken?: string,
  options: RolesFetchOptions = {},
): Promise<RolesFetchResult> {
  const cacheKey = `authContext_roles_${userId}`;
  // Defense-in-depth: a role cache must only ever exist for the CURRENT user.
  // Sweep any other user's role cache so a stale/cross-user entry can never be
  // read (complements the SIGNED_IN sweep in useSessionManager).
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith("authContext_roles_") && k !== cacheKey) {
        sessionStorage.removeItem(k);
      }
    }
  } catch {
    /* sessionStorage unavailable — non-fatal */
  }
  const cachedRoles = sessionStorage.getItem(cacheKey);
  let cached: RolesCacheEntry | null = null;

  if (cachedRoles) {
    try { cached = JSON.parse(cachedRoles) as RolesCacheEntry; } catch { cached = null; }
    if (cached && !options.bypassCache) {
      const cacheAge = Date.now() - cached.timestamp;
      if (cacheAge < ROLES_CACHE_TTL_MS) {
        prodConsole.log('[AuthContext] Using cached roles:', cached.roles);
        return {
          data: cached.roles as UserRole[],
          error: null,
          authorityVersion: parseAuthorityVersion(cached.authorityVersion),
        };
      }
    }
  }

  // CRITICAL — resolve a token that PROVABLY belongs to `userId`. During a
  // session switch (a different user logging in on a shared device) the axios
  // interceptor resolves the token via supabase.auth.getSession(), which can
  // briefly return the PREVIOUS session and thus the prior user's roles —
  // cached under this user's id (cross-user role poisoning → wrong dashboard).
  // Prefer the explicitly-passed event token; otherwise read the live session
  // and accept it ONLY if its user matches userId. If we cannot get a matching
  // token we refuse to fetch (return no roles, do NOT cache) so the next auth
  // event re-fetches with the correct token rather than poisoning the cache.
  let resolvedToken: string | undefined = accessToken;
  let sessionLookupError: Error | null = null;
  // INV-SEC-028: in web-session mode there is no token; the cookie transport
  // carries the session and the in-memory principal must be this user.
  const webSession = isBffWebSessionMode();
  const sessionIsUser = () => getWebSessionStore().currentUserId() === userId;
  if (!resolvedToken && !webSession) {
    try {
      const { data: sess, error } = await supabase.auth.getSession();
      if (error) throw error;
      if (sess.session?.user?.id === userId) {
        resolvedToken = sess.session.access_token;
      }
    } catch (error) {
      sessionLookupError = error instanceof Error ? error : new Error(String(error));
    }
  }
  if (webSession ? !sessionIsUser() : !resolvedToken) {
    prodConsole.warn(
      '[AuthContext] No session token matching user; skipping role fetch to avoid cross-user cache poisoning:',
      userId,
    );
    return { data: [], error: sessionLookupError, authorityVersion: null };
  }

  let rolesData: { role: string }[] | null = null;
  let rolesError: Error | null = null;
  const maxRetries = 2;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    prodConsole.log(`[AuthContext] Fetching roles attempt ${attempt + 1}/${maxRetries} for user:`, userId);
    const queryStartTime = Date.now();

    try {
      // Fetch with the resolved, user-matched token explicitly (never the axios
      // interceptor, whose "current session" lookup races during a switch). Use
      // the SAME base URL as the canonical client (backendApi) — in production
      // that is the cross-origin backend (VITE_API_URL), NOT a relative path,
      // which would resolve against the portal origin and hit the SPA
      // index.html rewrite instead of the API (audit F-013).
      const apiBase = (backendApi.defaults.baseURL ?? '/api/v1').replace(/\/$/, '');
      const rolePromise = webSession
        ? backendApi.get('/auth/roles').then((r) => ({ data: r.data as unknown }))
        : fetch(`${apiBase}/auth/roles`, {
            headers: { Authorization: `Bearer ${resolvedToken}` },
          }).then(async (r) => {
            if (!r.ok) throw new Error(`/auth/roles ${r.status}`);
            const body = (await r.json()) as { data?: { roles: string[] } };
            return { data: body.data ?? body };
          });
      const result = await Promise.race([
        rolePromise,
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error('[Timeout] Role query exceeded 5 seconds')), 5000)
        )
      ]);
      const rawResponse = result.data;
      const authorityVersion = parseAuthorityVersion(
        (rawResponse as { authorityVersion?: unknown })?.authorityVersion,
      );
      const raw = rawResponse;
      rolesData = Array.isArray(raw)
        ? raw
        : (raw as { roles: string[] })?.roles?.map(r => ({ role: r })) ?? [];
      if (!authorityVersion && options.requireAuthorityVersion) {
        throw new Error('/auth/roles omitted a valid authorityVersion');
      }
      cached = { roles: rolesData, timestamp: Date.now(), authorityVersion };
      rolesError = null;

      const queryDuration = Date.now() - queryStartTime;
      prodConsole.log(`[AuthContext] Roles query completed in ${queryDuration}ms:`, {
        success: true,
        roleCount: rolesData?.length ?? 0,
        roles: rolesData?.map(r => r.role) ?? []
      });
    } catch (err) {
      rolesError = err instanceof Error ? err : new Error(String(err));
      prodConsole.warn('[AuthContext] Role query failed:', rolesError.message);
    }

    if (!rolesError) break;

    const errMsg = rolesError.message || '';
    const isNetworkError =
      errMsg.includes('name resolution') ||
      errMsg.includes('fetch') ||
      errMsg.includes('network') ||
      errMsg.includes('ECONNREFUSED');

    if (isNetworkError && attempt < maxRetries - 1) {
      prodConsole.warn(`[AuthContext] Network error fetching roles (Attempt ${attempt + 1}/${maxRetries}):`, errMsg);
      await new Promise(resolve => setTimeout(resolve, 500));
    } else {
      break;
    }
  }

  if (rolesError) {
    return { data: [], error: rolesError, authorityVersion: null };
  }
  // The shared cookie changed identity mid-flight: never cache another
  // principal's roles under this user.
  if (webSession && !sessionIsUser()) {
    return { data: [], error: null, authorityVersion: null };
  }

  const normalized = normalizeRoles(rolesData || []);
  const authorityVersion = parseAuthorityVersion(cached?.authorityVersion);

  // Cache the fetched roles
  sessionStorage.setItem(cacheKey, JSON.stringify({
    roles: normalized,
    timestamp: Date.now(),
    authorityVersion,
  }));

  return { data: normalized, error: null, authorityVersion };
}
