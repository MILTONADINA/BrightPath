import { useCallback, useRef } from "react";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";
import { backendApi } from "@/lib/api/backendApi";
import { normalizeRoles } from "./auth-utils";
import type { Profile, UserRole } from "./auth-types";

interface ProfileManagerCallbacks {
  user: User | null;
  setProfile: (profile: Profile | null) => void;
  setRoles: (roles: UserRole[]) => void;
  setUser: (user: User | null) => void;
  setSession: (session: import("@supabase/supabase-js").Session | null) => void;
  setIsLoading: (loading: boolean) => void;
  navigate: (path: string, options?: { replace?: boolean }) => void;
}

/**
 * Fetches a user profile from the backend API with retry logic for network errors.
 * Returns the profile data or null if not found / on error.
 */
async function fetchProfileWithRetry(): Promise<{ data: Profile | null; error: Error | null }> {
  let profileData: Profile | null = null;
  let profileError: Error | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const result = await backendApi.get<Profile>('/users/me/profile');
      profileData = result.data;
      profileError = null;
      break;
    } catch (err) {
      profileError = err instanceof Error ? err : new Error(String(err));
      const errMessage = profileError.message || '';

      if (
        errMessage.includes('name resolution') ||
        errMessage.includes('fetch') ||
        errMessage.includes('network') ||
        errMessage.includes('ECONNREFUSED')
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
 * Fetches user roles from the backend API with retry logic and caching.
 */
async function fetchRolesWithRetry(
  userId: string,
  accessToken?: string,
): Promise<{ data: UserRole[]; error: Error | null }> {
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

  if (cachedRoles) {
    let cached;
    try { cached = JSON.parse(cachedRoles); } catch { cached = null; }
    if (cached) {
      const cacheAge = Date.now() - cached.timestamp;
      if (cacheAge < 5 * 60 * 1000) {
        prodConsole.log('[AuthContext] Using cached roles:', cached.roles);
        return { data: cached.roles, error: null };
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
  if (!resolvedToken) {
    try {
      const { data: sess } = await supabase.auth.getSession();
      if (sess.session?.user?.id === userId) {
        resolvedToken = sess.session.access_token;
      }
    } catch {
      /* getSession unavailable — handled below */
    }
  }
  if (!resolvedToken) {
    prodConsole.warn(
      '[AuthContext] No session token matching user; skipping role fetch to avoid cross-user cache poisoning:',
      userId,
    );
    return { data: [], error: null };
  }

  let rolesData: { role: string }[] | null = null;
  let rolesError: Error | null = null;
  const maxRetries = 2;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    prodConsole.log(`[AuthContext] Fetching roles attempt ${attempt + 1}/${maxRetries} for user:`, userId);
    const queryStartTime = Date.now();

    try {
      // Always fetch with the resolved, user-matched token explicitly (never the
      // interceptor, whose "current session" lookup races during a switch).
      const rolePromise = fetch('/api/v1/auth/roles', {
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
      const raw = result.data;
      rolesData = Array.isArray(raw)
        ? raw
        : (raw as { roles: string[] })?.roles?.map(r => ({ role: r })) ?? [];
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
    return { data: [], error: rolesError };
  }

  const normalized = normalizeRoles(rolesData || []);

  // Cache the fetched roles
  sessionStorage.setItem(cacheKey, JSON.stringify({ roles: normalized, timestamp: Date.now() }));

  return { data: normalized, error: null };
}

/**
 * Hook that provides the fetchUserData callback for loading profile + roles.
 */
export function useProfileManager({
  user,
  setProfile,
  setRoles,
  setUser,
  setSession,
  setIsLoading,
  navigate,
}: ProfileManagerCallbacks) {
  // Keep the latest `user` in a ref so fetchUserData can read user_metadata
  // fallbacks WITHOUT listing `user` in its deps. Depending on `user` made
  // fetchUserData a brand-new function on every auth-state change; because
  // useSessionManager's effect depends on fetchUserData AND calls setUser, that
  // produced an infinite re-subscribe/re-fetch loop (thousands of
  // /users/me/profile requests → ERR_INSUFFICIENT_RESOURCES, dashboard stuck
  // on "Loading…"). Reading from a ref makes fetchUserData stable.
  const userRef = useRef(user);
  userRef.current = user;

  const fetchUserData = useCallback(
    async (userId: string, userEmail?: string, accessToken?: string) => {
      const user = userRef.current;
      try {
        // Validate userId before making any API calls
        if (!userId || typeof userId !== 'string' || userId.trim() === '') {
          prodConsole.warn('[AuthContext] Invalid userId provided to fetchUserData:', userId);
          setProfile(null);
          setRoles([]);
          setIsLoading(false);
          return;
        }

        // --- Fetch profile ---
        const { data: profileData, error: profileError } = await fetchProfileWithRetry();

        if (profileError) {
          const isNotFound = (profileError as unknown as { response?: { status?: number } })?.response?.status === 404;
          if (!isNotFound) {
            prodConsole.error("Failed to fetch user profile:", profileError.message);
          }
          if (user) {
            prodConsole.warn('[AuthContext] No profile found in DB for user:', userId);
            const metaTenantId = user.user_metadata?.tenant_id || null;
            const metaSchoolId = user.user_metadata?.school_id || null;
            setProfile({
              id: userId,
              tenant_id: metaTenantId,
              school_id: metaSchoolId,
              full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'User',
              email: userEmail || user.email || '',
              phone: '',
              gender: '',
              avatar_url: '',
              status: 'active',
              archived_at: null,
              created_at: new Date().toISOString(),
              onboarding_complete: false,
            } as Profile);
          } else {
            setProfile(null);
          }
        } else if (profileData) {
          // Check user status - prevent suspended/archived users from accessing
          if (profileData.status === "suspended") {
            prodConsole.warn("User account is suspended:", userId);
            await supabase.auth.signOut();
            setUser(null);
            setSession(null);
            setProfile(null);
            setRoles([]);
            navigate("/auth?error=suspended");
            return;
          }

          if (profileData.status === "archived") {
            prodConsole.warn("User account is archived:", userId);
            await supabase.auth.signOut();
            setUser(null);
            setSession(null);
            setProfile(null);
            setRoles([]);
            navigate("/auth?error=archived");
            return;
          }

          setProfile(profileData);
        }

        // --- Fetch roles ---
        const { data: fetchedRoles, error: rolesError } = await fetchRolesWithRetry(userId, accessToken);

        if (rolesError) {
          const isNotFound = (rolesError as unknown as { response?: { status?: number } })?.response?.status === 404;
          if (!isNotFound) {
            prodConsole.warn('[AuthContext] RAW ROLES ERROR:', rolesError.message);
            prodConsole.error("Failed to fetch user roles:", rolesError.message);
          }
          // FALLBACK: Use role from user metadata if available — but ONLY when
          // the captured `user` ref is actually the user we're fetching for.
          // During a session switch `user` (userRef.current) can lag behind
          // `userId`; trusting its metadata would cache the PREVIOUS user's role
          // under this user's id (cross-user poisoning).
          const metadataRole =
            user?.id === userId ? user?.user_metadata?.role : undefined;
          if (metadataRole) {
            prodConsole.warn('[AuthContext] No roles from backend, using fallback from user metadata:', metadataRole);
            const fallbackRoles = [{ role: metadataRole }];
            setRoles(fallbackRoles as UserRole[]);
            const cacheKey = `authContext_roles_${userId}`;
            sessionStorage.setItem(cacheKey, JSON.stringify({ roles: fallbackRoles, timestamp: Date.now() }));
          } else {
            setRoles([]);
            const cacheKey = `authContext_roles_${userId}`;
            sessionStorage.setItem(cacheKey, JSON.stringify({ roles: [], timestamp: Date.now() }));
          }
        } else {
          // If normalized roles are empty, fall back to metadata
          if (fetchedRoles.length === 0) {
            const metadataRole = user?.user_metadata?.role;
            if (metadataRole) {
              prodConsole.warn('[AuthContext] Empty roles from DB, using fallback from user metadata:', metadataRole);
              fetchedRoles.push({ role: metadataRole });
            }
          }
          setRoles(fetchedRoles);
        }
      } catch (error) {
        prodConsole.error("Error fetching user data:", error);
        setProfile(null);
        setRoles([]);
      } finally {
        setIsLoading(false);
      }
    },
    [navigate, setProfile, setRoles, setUser, setSession, setIsLoading]
  );

  return { fetchUserData };
}
