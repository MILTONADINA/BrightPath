/**
 * Authentication Flow (audited 2026-03-28)
 *
 * 1. User submits email + password on /auth page
 * 2. Calls supabase.auth.signInWithPassword({ email, password })
 * 3. Supabase returns a Session (JWT stored in Supabase's own managed storage —
 *    NOT raw localStorage. Supabase JS SDK handles token persistence internally.)
 * 4. onAuthStateChange fires → fetchUserData(userId) called
 * 5. fetchUserData calls backendApi.get('/users/me/profile') and backendApi.get('/auth/roles')
 *    — both use the JWT (no userId in URL); interceptor attaches token automatically
 * 6. On 401 response, backend-api-client.ts refreshes the session via
 *    supabase.auth.refreshSession() and retries the request once
 * 7. Profile + roles are set in React state, isLoading becomes false
 * 8. ProtectedRoute renders the dashboard
 * FR-005: in BFF mode (the only production mode) steps 2-6 go to the same-origin
 * web-session endpoints via ./bff/useBffAuthSession and supabase.auth is unused.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  Fragment,
  ReactNode,
} from "react";
import { User, Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/auth/supabase-client";
import { RateLimiter } from "@/lib/rate-limiter";
import { prodConsole } from "@/lib/production-logger";
import { useNavigate } from "react-router-dom";

import type { Profile, UserRole, TenantSetupData, AuthContextType } from "./auth-types";
import { checkHasRole, checkHasAnyRole, checkHasPermission } from "./auth-utils";
import { useProfileManager } from "./useProfileManager";
import { clearRolesCache } from "./useProfileManager.roles";
import { useSessionManager } from "./useSessionManager";
import { BFF_SIGNUP_UNAVAILABLE_MESSAGE, useBffAuthSession } from "./bff/useBffAuthSession";
import { isBffSessionMode } from "@/lib/bff/web-session/session-mode.config";
import { signUpUser, signInUser, signOutUser } from "./auth-helpers";
import { trackEvent } from "@/lib/posthog";
import {
  clearFinanceAuthorityQueries,
  FINANCE_AUTHORITY_CHANGED_EVENT,
} from "@/lib/finance-authority-cache";

// Re-export types for consumers that import from AuthContext
export type { Profile, UserRole, TenantSetupData, AuthContextType };

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const bffMode = isBffSessionMode(); // build-time constant: hook order is stable

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [authorityEpoch, setAuthorityEpoch] = useState(0);
  const authorityVersionRef = useRef<string | null>(null);

  // useNavigate is safe here because AuthProvider is rendered inside BrowserRouter in App.tsx
  // This is guaranteed by the component tree: BrowserRouter > ErrorBoundary > AuthProvider
  const navigate = useNavigate();

  // AuthProvider is rendered inside QueryClientProvider (App.tsx), so the
  // app-wide query cache is reachable here for the logout flush below.
  const queryClient = useQueryClient();
  const transitionAuthority = useCallback(() => {
    clearFinanceAuthorityQueries(queryClient);
    setAuthorityEpoch((epoch) => epoch + 1);
  }, [queryClient]);

  // Rate limiter for login attempts: 5 attempts per 15 minutes
  const loginRateLimiter = new RateLimiter("login", 5, 15 * 60 * 1000);

  // Stable void-returning adapter: navigate() may return a promise that never rejects.
  const navigateVoid = useCallback(
    (path: string, options?: { replace?: boolean }) => {
      void navigate(path, options);
    },
    [navigate],
  );

  // Profile + roles fetching (extracted)
  const {
    fetchUserData: loadUserData,
    invalidateUserDataRequests,
  } = useProfileManager({
    user,
    setProfile,
    setRoles,
    setUser,
    setSession,
    setIsLoading,
    navigate: navigateVoid,
  });
  const fetchUserData = useCallback(
    async (...args: Parameters<typeof loadUserData>) => {
      // `/auth/roles` exposes names, not authorizedRoleRows organization ids.
      // Evict before every refresh so a same-role reassignment cannot reuse a
      // still-fresh finance snapshot produced under the old server scope.
      transitionAuthority();
      const result = await loadUserData(...args);
      if (result) authorityVersionRef.current = result.authorityVersion;
      return result;
    },
    [loadUserData, transitionAuthority],
  );
  const loadSessionUserData = useCallback(
    async (...args: Parameters<typeof loadUserData>) => {
      const previousVersion = authorityVersionRef.current;
      const options = args[3];
      const result = await loadUserData(args[0], args[1], args[2], {
        ...options,
        beforeAuthorityCommit: (nextVersion) => {
          authorityVersionRef.current = nextVersion;
          if (
            options?.compareAuthority &&
            (!previousVersion ||
              !nextVersion ||
              previousVersion !== nextVersion)
          ) {
            transitionAuthority();
          }
        },
      });
      if (!result) return undefined;
      return result;
    },
    [loadUserData, transitionAuthority],
  );
  const resetAuthorityVersion = useCallback(() => {
    authorityVersionRef.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener(FINANCE_AUTHORITY_CHANGED_EVENT, transitionAuthority);
    return () =>
      window.removeEventListener(
        FINANCE_AUTHORITY_CHANGED_EVENT,
        transitionAuthority,
      );
  }, [transitionAuthority]);

  // Session lifecycle management (extracted)
  const { createSafetyTimeout } = useSessionManager({
    setUser,
    setSession,
    setProfile,
    setRoles,
    setIsLoading,
    invalidateUserData: invalidateUserDataRequests,
    resetAuthorityVersion,
    transitionAuthority,
    // Session events classify credential refresh vs authority refresh before
    // loading. Explicit refreshUserData still uses the wrapper above.
    fetchUserData: loadSessionUserData,
    enabled: !bffMode,
  });
  const bff = useBffAuthSession({
    enabled: bffMode, setUser, setSession, setProfile, setRoles, setIsLoading,
    invalidateUserData: invalidateUserDataRequests, resetAuthorityVersion,
    transitionAuthority, fetchUserData: loadSessionUserData,
  });

  // Safety timeout to prevent infinite loading
  useEffect(() => {
    return createSafetyTimeout(isLoading);
  }, [isLoading, createSafetyTimeout]);

  const signUp = async (
    email: string,
    password: string,
    fullName: string,
    tenantData: TenantSetupData
  ) => {
    // FR-005: no BFF signup ceremony exists yet, so BFF mode keeps it disabled.
    if (bffMode) return { error: new Error(BFF_SIGNUP_UNAVAILABLE_MESSAGE) };
    const result = await signUpUser(email, password, fullName, tenantData);
    // SG-8 product funnel: a new account + tenant were created.
    if (!result.error) trackEvent("user_signup", { method: "password" });
    return result;
  };

  const signIn = async (identifier: string, password: string) => {
    const result = bffMode
      ? await bff.signIn(identifier, password)
      : await signInUser(identifier, password, loginRateLimiter);
    // SG-8 product funnel: a user authenticated successfully.
    if (!result.error) trackEvent("user_login", { method: "password" });
    return result;
  };

  const signOut = async () => {
    await (bffMode ? bff.signOut() : signOutUser(user?.id));
    // Tenant-isolation (CLAUDE.md Rule 8): logout is SPA navigation, so the
    // QueryClient survives into the next login. Clear it so a different
    // account on the same tab is never served the previous account's
    // cached data (staleTime 5min + refetchOnMount:false made this leak
    // deterministic before this flush).
    queryClient.clear();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
    resetAuthorityVersion();
    void navigate("/", { replace: true }); // navigate never rejects
  };

  const refreshToken = async () => {
    try {
      if (bffMode) await bff.refreshToken();
      else {
        const { error } = await supabase.auth.refreshSession();
        if (error) throw error;
      }
    } catch (error) {
      prodConsole.error("Error refreshing token:", error);
      await signOut();
    }
  };

  // Public method to refresh user profile and roles data
  const refreshUserData = async () => {
    let userId = user?.id;

    if (!userId && bffMode) userId = (await bff.principalUserId()) ?? undefined;
    else if (!userId) {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      userId = sessionData?.session?.user?.id;
    }

    if (userId) {
      // An explicit refresh must bypass a previously successful cache so role
      // changes and recovery after a transient roles outage are observable now.
      clearRolesCache(userId);
      setIsLoading(true);
      await fetchUserData(userId);
    }
  };

  // Role/permission helpers delegating to pure functions
  const hasRole = (role: string) => checkHasRole(roles, role);
  const hasAnyRole = (roleList: string[]) => checkHasAnyRole(roles, roleList);
  const hasPermission = (permission: string) => checkHasPermission(roles, permission);
  const getCurrentTenantId = () => profile?.tenant_id ?? null;
  // Prefer the canonical organization_id; fall back to school_id during
  // the Q-3 transition window (backend dual-writes both columns).
  const getCurrentOrganizationId = () =>
    profile?.organization_id ?? profile?.school_id ?? null;
  // Legacy alias — same value, kept until callers move to
  // getCurrentOrganizationId.
  const getCurrentSchoolId = getCurrentOrganizationId;
  const getCurrentUserRoles = () => roles;

  const value: AuthContextType = {
    user,
    session,
    profile,
    roles,
    isLoading,
    signUp,
    signIn,
    signOut,
    refreshToken,
    refreshUserData,
    hasRole,
    hasAnyRole,
    hasPermission,
    getCurrentTenantId,
    getCurrentSchoolId,
    getCurrentOrganizationId,
    getCurrentUserRoles,
  };

  return (
    <AuthContext.Provider value={value}>
      <Fragment key={authorityEpoch}>{children}</Fragment>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
