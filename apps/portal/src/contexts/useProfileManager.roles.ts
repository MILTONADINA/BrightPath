import { currentWebSessionPrincipal } from "@/lib/api/auth/web-session";
import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import { readUserData, UserDataHttpError } from "@/lib/auth/user-data-reads";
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
  /** Explicit refresh: share only a roles read started at or after this instant. */
  freshSince?: number;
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
  // FR-011: the portal holds no provider token. Roles load through the BFF
  // cookie, and only when the live web-session principal IS `userId`. The
  // check happens before the cache read so a signed-out or switched session
  // cannot render another principal's cached roles.
  const sessionUserId = currentWebSessionPrincipal()?.userId ?? null;
  if (accessToken !== undefined || sessionUserId !== userId) {
    prodConsole.warn(
      '[AuthContext] No web session matching user; skipping role fetch to avoid cross-user cache poisoning:',
      userId,
    );
    return { data: [], error: null, authorityVersion: null };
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
      // Single-flight: concurrent loads in one authority epoch share this read.
      const rolePromise = readUserData('roles', () => fetch(`${apiBase}/auth/roles`, {
        credentials: 'include',
        headers: { Accept: 'application/json' },
      }).then(async (r) => {
        if (!r.ok) {
          throw new UserDataHttpError(`/auth/roles ${r.status}`, r.status, r.headers?.get('Retry-After') ?? null);
        }
        const body = (await r.json()) as { data?: { roles: string[] } };
        return { data: body.data ?? body };
      }), { freshSince: options.freshSince, subject: userId });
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
