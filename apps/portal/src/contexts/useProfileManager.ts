import { useCallback, useRef } from "react";
import { User } from "@supabase/supabase-js";
import { prodConsole } from "@/lib/production-logger";
import { clearRolesCache, fetchRolesWithRetry } from "./useProfileManager.roles";
import { signOutUser } from "./auth-helpers";
import type { Profile, UserRole } from "./auth-types";
import { fetchProfileForUser } from "./profile-request";

interface ProfileManagerCallbacks {
  user: User | null;
  setProfile: (profile: Profile | null) => void;
  setRoles: (roles: UserRole[]) => void;
  /** ADR-006: grant schools from the same /auth/roles read as the roles. */
  setGrantSchools: (schoolIds: string[]) => void;
  setUser: (user: User | null) => void;
  setSession: (session: import("@supabase/supabase-js").Session | null) => void;
  setIsLoading: (loading: boolean) => void;
  navigate: (path: string, options?: { replace?: boolean }) => void;
}

export interface UserDataLoadOptions {
  bypassRolesCache?: boolean;
  /** Explicit refresh: share only reads started at or after this instant. */
  freshSince?: number;
  compareAuthority?: boolean;
  beforeAuthorityCommit?: (authorityVersion: string | null) => void;
}

export interface UserDataLoadResult {
  authorityVersion: string | null;
}

/**
 * Fetches a user profile from the backend API with retry logic for network errors.
 * Returns the profile data or null if not found / on error.
 */
async function fetchProfileWithRetry(
  userId: string,
  accessToken?: string,
  freshSince?: number,
): Promise<{ data: Profile | null; error: Error | null }> {
  let profileData: Profile | null = null;
  let profileError: Error | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      profileData = await fetchProfileForUser(userId, accessToken, { freshSince });
      profileError = null;
      break;
    } catch (err) {
      profileError = err instanceof Error ? err : new Error(String(err));
      const errMessage = profileError.message || '';

      if (
        errMessage.includes('name resolution') ||
        errMessage.includes('fetch') ||
        errMessage.includes('network') ||
        errMessage.includes('ECONNREFUSED') ||
        errMessage.toLowerCase().includes('timeout')
      ) {
        prodConsole.warn(`[AuthContext] Network error fetching profile (Attempt ${attempt + 1}/3):`, errMessage);
        if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 1000));
      } else {
        break;
      }
    }
  }

  return { data: profileData, error: profileError };
}


/**
 * Hook that provides the fetchUserData callback for loading profile + roles.
 */
export function useProfileManager({
  setProfile,
  setRoles,
  setGrantSchools,
  setUser,
  setSession,
  setIsLoading,
  navigate,
}: ProfileManagerCallbacks) {
  // `user` is deliberately not a dependency of fetchUserData: depending on it
  // made a new function on every auth-state change, and useSessionManager's
  // effect then re-subscribed and re-fetched without end.
  const requestGenerationRef = useRef(0);

  const invalidateUserDataRequests = useCallback(() => {
    requestGenerationRef.current += 1;
  }, []);

  const fetchUserData = useCallback(
    async (
      userId: string,
      _userEmail?: string,
      accessToken?: string,
      options: UserDataLoadOptions = {},
    ): Promise<UserDataLoadResult | undefined> => {
      const requestGeneration = ++requestGenerationRef.current;
      const isCurrentRequest = () =>
        requestGenerationRef.current === requestGeneration;
      let authorityCommitted = false;
      const commitAuthority = (authorityVersion: string | null) => {
        authorityCommitted = true;
        options.beforeAuthorityCommit?.(authorityVersion);
      };
      try {
        // Validate userId before making any API calls
        if (!userId || typeof userId !== 'string' || userId.trim() === '') {
          prodConsole.warn('[AuthContext] Invalid userId provided to fetchUserData:', userId);
          setProfile(null);
          setRoles([]);
          setGrantSchools([]);
          setIsLoading(false);
          return;
        }

        // --- Fetch profile ---
        const { data: profileData, error: profileError } =
          await fetchProfileWithRetry(userId, accessToken, options.freshSince);
        if (!isCurrentRequest()) return;
        let nextProfile: Profile | null = null;

        if (profileError) {
          // features/feature-21 OP-4: a failed read (a release refusal too) is
          // unavailable, never "no profile". Publish none, and build none from
          // user metadata, which the user can write.
          prodConsole.error("Failed to fetch user profile:", profileError.message);
        } else if (profileData) {
          // Check user status - prevent suspended/archived users from accessing
          if (profileData.status === "suspended" || profileData.status === "archived") {
            if (!isCurrentRequest()) return;
            const blocked = profileData.status;
            prodConsole.warn(`User account is ${blocked}:`, userId);
            try {
              await signOutUser(null);
            } catch (signOutError) {
              // Remote revocation can fail; the blocked principal must still
              // leave local identity state (FR-018 local private-state clear).
              prodConsole.error("Sign-out failed for blocked account:", signOutError);
            }
            if (!isCurrentRequest()) return;
            setUser(null);
            setSession(null);
            setProfile(null);
            setRoles([]);
            setGrantSchools([]);
            navigate(`/auth?error=${blocked}`);
            return;
          }

          nextProfile = profileData;
        }

        // --- Fetch roles ---
        const {
          data: fetchedRoles,
          error: rolesError,
          authorityVersion,
          grantSchools,
        } = await fetchRolesWithRetry(userId, accessToken, {
          bypassCache: options.bypassRolesCache,
          requireAuthorityVersion: options.compareAuthority,
          freshSince: options.freshSince,
        });
        if (!isCurrentRequest()) return;

        // On a same-identity authority probe, profile scope and roles must not
        // render until the caller has compared the atomic server version and
        // evicted old-scope observers. Otherwise profile B can briefly render
        // against cached organization-A data while /auth/roles is in flight.
        commitAuthority(authorityVersion);
        setProfile(nextProfile);

        // SECURITY (R10-20): the backend /auth/roles endpoint is the ONLY
        // canonical role source (CLAUDE.md Rule 10). We deliberately do NOT
        // fall back to supabase user.user_metadata.role: unlike app_metadata,
        // user_metadata is writable by the user themselves via
        // supabase.auth.updateUser({ data: { role: 'admin' } }), so trusting it
        // would let a user with no user_roles rows self-render admin/higher-tier
        // UI. On any backend error or empty result we fail closed to no roles —
        // the backend RolesGuard re-checks roles fresh on every request, so an
        // empty client role set simply renders the unprivileged UI.
        if (rolesError) {
          const isNotFound = (rolesError as unknown as { response?: { status?: number } })?.response?.status === 404;
          if (!isNotFound) {
            prodConsole.warn('[AuthContext] RAW ROLES ERROR:', rolesError.message);
            prodConsole.error("Failed to fetch user roles:", rolesError.message);
          }
          setRoles([]);
          // An outage is not authoritative evidence that the user has no
          // roles. Fail closed for this render, but leave no successful-looking
          // empty cache entry that would suppress recovery for the cache TTL.
          clearRolesCache(userId);
          setGrantSchools([]);
        } else {
          setRoles(fetchedRoles);
          setGrantSchools(grantSchools);
        }
        return { authorityVersion };
      } catch (error) {
        if (!isCurrentRequest()) return;
        if (options.compareAuthority && !authorityCommitted) {
          commitAuthority(null);
        }
        prodConsole.error("Error fetching user data:", error);
        setProfile(null);
        setRoles([]);
        setGrantSchools([]);
      } finally {
        if (isCurrentRequest()) setIsLoading(false);
      }
    },
    [navigate, setProfile, setRoles, setGrantSchools, setUser, setSession, setIsLoading]
  );

  return { fetchUserData, invalidateUserDataRequests };
}
