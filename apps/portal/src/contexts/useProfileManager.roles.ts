import { currentWebSessionPrincipal } from "@/lib/api/auth/web-session";
import { prodConsole } from "@/lib/production-logger";
import { invalidateSessionRoles, readSessionRoles } from "@/lib/auth/session-roles";
import { normalizeRoles } from "./auth-utils";
import type { UserRole } from "./auth-types";

interface RolesFetchOptions {
  bypassCache?: boolean;
  requireAuthorityVersion?: boolean;
  /** Explicit refresh: still shares a read this session already has in flight. */
  freshSince?: number;
}

interface RolesFetchResult {
  data: UserRole[];
  error: Error | null;
  authorityVersion: string | null;
  /** ADR-006: leaf schools of the principal's current school role grants. */
  grantSchools: string[];
}

/** Persisted keys written by earlier builds; never read, only removed. */
const LEGACY_CACHE_PREFIX = "authContext_roles_";

function purgeLegacyRoleCache(userId?: string): void {
  try {
    if (userId) {
      sessionStorage.removeItem(`${LEGACY_CACHE_PREFIX}${userId}`);
      return;
    }
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k?.startsWith(LEGACY_CACHE_PREFIX)) sessionStorage.removeItem(k);
    }
  } catch {
    /* sessionStorage unavailable — nothing persisted to purge */
  }
}

/**
 * Invalidate the session's roles so a role grant, impersonation change or an
 * explicit refresh is observed on the next read.
 *
 * The roles themselves live in ONE in-memory session read
 * (`lib/auth/session-roles`): nothing about roles is written to storage any
 * more, so an earlier build's persisted entry can only ever be deleted here.
 * Call this after a role-mutation so the change is reflected immediately.
 */
export function clearRolesCache(userId?: string): void {
  invalidateSessionRoles();
  purgeLegacyRoleCache(userId);
}

/**
 * Fetches the signed-in principal's roles through the one shared session read.
 *
 * Extracted from useProfileManager.ts to keep that file under the portal
 * 300-line god-file limit (audit F-034).
 *
 * The web-session principal check stays ahead of the read so a signed-out or
 * switched session cannot render another identity's roles (FR-011). The read
 * itself is single-flight and session-cached, so the profile load, the
 * onboarding check and every remounted consumer share one `/auth/roles`
 * request instead of spending the backend's short-window throttle.
 */
export async function fetchRolesWithRetry(
  userId: string,
  accessToken?: string,
  options: RolesFetchOptions = {},
): Promise<RolesFetchResult> {
  const sessionUserId = currentWebSessionPrincipal()?.userId ?? null;
  if (accessToken !== undefined || sessionUserId !== userId) {
    prodConsole.warn(
      '[AuthContext] No web session matching user; skipping role fetch to avoid cross-user cache poisoning:',
      userId,
    );
    return { data: [], error: null, authorityVersion: null, grantSchools: [] };
  }

  // An explicit refresh or a session-authority probe must not be answered from
  // a previously settled read; a read already in flight is reused by the store.
  if (options.bypassCache || options.freshSince !== undefined) {
    clearRolesCache(userId);
  }

  try {
    const snapshot = await readSessionRoles();
    if (!snapshot.authorityVersion && options.requireAuthorityVersion) {
      throw new Error('/auth/roles omitted a valid authorityVersion');
    }
    return {
      data: normalizeRoles(snapshot.roles.map((role) => ({ role }))),
      error: null,
      authorityVersion: snapshot.authorityVersion,
      grantSchools: snapshot.grantSchools,
    };
  } catch (error) {
    const rolesError = error instanceof Error ? error : new Error(String(error));
    prodConsole.warn('[AuthContext] Role query failed:', rolesError.message);
    return { data: [], error: rolesError, authorityVersion: null, grantSchools: [] };
  }
}
