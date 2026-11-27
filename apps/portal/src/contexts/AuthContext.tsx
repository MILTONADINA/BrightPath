/**
 * Authentication Flow (FR-011, ADR-005 web-session BFF)
 *
 * 1. User submits email + password on /auth
 * 2. signInUser → POST /api/v1/auth/web-session/login (same-origin, cookie)
 * 3. NestJS performs the provider password ceremony and sets the opaque
 *    HttpOnly `__Host-bp_session` cookie; JS receives only the principal and
 *    the session-bound CSRF value — never a provider token (session is null)
 * 4. The web-session SIGNED_IN event → fetchUserData(userId) via the cookie
 * 5. On 401, backendApi rotates the handle (POST /auth/web-session/refresh)
 *    and retries once; every unsafe request carries X-BP-CSRF, never Bearer
 * 6. Profile + roles are set in React state, isLoading becomes false
 */
import {
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  Fragment,
  ReactNode,
} from "react";
import type { User, Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { prodConsole } from "@/lib/production-logger";
import {
  currentWebSessionPrincipal,
  webSessionRefresh,
} from "@/lib/api/auth/web-session";
import { useNavigate } from "react-router-dom";
import { AuthContext } from "@/lib/auth/auth-context-object";
import { currentSchoolOf } from "@/lib/auth/current-school";
import { BffAuthProvider } from "@/lib/web-session/BffAuthProvider";
import { StepUpProvider } from "@/components/web-session/useStepUp";
import { getPortalSessionMode } from "@/lib/web-session/session-mode";

import type { Profile, UserRole, TenantSetupData, AuthContextType } from "./auth-types";
import { checkHasRole, checkHasAnyRole, checkHasPermission } from "./auth-utils";
import { useProfileManager } from "./useProfileManager";
import { clearRolesCache } from "./useProfileManager.roles";
import { useSessionManager } from "./useSessionManager";
import { signUpUser, signInUser, signOutUser } from "./auth-helpers";
import { trackEvent } from "@/lib/posthog";
import {
  clearFinanceAuthorityQueries,
  FINANCE_AUTHORITY_CHANGED_EVENT,
} from "@/lib/finance-authority-cache";
import { purgeTertiaryExamViewCache } from "@/lib/tertiary-exams-cache/view-cache";

// Re-export types for consumers that import from AuthContext
export type { Profile, UserRole, TenantSetupData, AuthContextType };

export function AuthProvider({ children }: { children: ReactNode }) {
  // The mode is fixed for a build, so this branch never changes between renders.
  const mode = getPortalSessionMode();
  if (mode === "unavailable") return <BffAuthProvider disabled>{children}</BffAuthProvider>;
  return <CookieAuthProvider><StepUpProvider>{children}</StepUpProvider></CookieAuthProvider>;
}

// Preserve the existing FR-011 profile, authority and cache lifecycle with BFF cookies.
function CookieAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [grantSchools, setGrantSchools] = useState<string[]>([]);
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
    setGrantSchools,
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
    const result = await signUpUser(email, password, fullName, tenantData);
    // SG-8 product funnel: a new account + tenant were created.
    if (!result.error) trackEvent("user_signup", { method: "password" });
    return result;
  };

  const signIn = async (identifier: string, password: string) => {
    const result = await signInUser(identifier, password);
    // SG-8 product funnel: a user authenticated successfully.
    if (!result.error) trackEvent("user_login", { method: "password" });
    return result;
  };

  const signOut = async () => {
    await signOutUser(user?.id);
    // Tenant-isolation (CLAUDE.md Rule 8): logout is SPA navigation, so the
    // QueryClient survives into the next login. Clear it so a different
    // account on the same tab is never served the previous account's
    // cached data (staleTime 5min + refetchOnMount:false made this leak
    // deterministic before this flush).
    queryClient.clear();
    purgeTertiaryExamViewCache("logout");
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
    setGrantSchools([]);
    resetAuthorityVersion();
    void navigate("/", { replace: true }); // navigate never rejects
  };

  const refreshToken = async () => {
    try {
      // Rotates the BFF handle; a dead session resolves null and signs out.
      const principal = await webSessionRefresh();
      if (!principal) throw new Error("Web session ended");
    } catch (error) {
      prodConsole.error("Error refreshing token:", error);
      await signOut();
    }
  };

  // Public method to refresh user profile and roles data
  const refreshUserData = async () => {
    let userId = user?.id;

    if (!userId) {
      userId = currentWebSessionPrincipal()?.userId;
    }

    if (userId) {
      // An explicit refresh must bypass a previously successful cache so role
      // changes and recovery after a transient roles outage are observable now.
      clearRolesCache(userId);
      setIsLoading(true);
      // Shares only reads started from now on: concurrent triggers (REFRESHED
      // probes, remounts) join this load; an older response is never reused.
      await fetchUserData(userId, undefined, undefined, { freshSince: Date.now() });
    }
  };

  // Role/permission helpers delegating to pure functions
  const hasRole = (role: string) => checkHasRole(roles, role);
  const hasAnyRole = (roleList: string[]) => checkHasAnyRole(roles, roleList);
  const hasPermission = (permission: string) => checkHasPermission(roles, permission);
  const getCurrentTenantId = () => profile?.tenant_id ?? null;
  // Prefer the canonical organization_id; fall back to school_id during
  // the Q-3 transition window (backend dual-writes both columns).
  // ADR-006: grant-only staff (no user_roles rows, no profile school) fall
  // back to their ONE grant school. Grant schools count only while a profile
  // is held: every sign-out/principal-reset path clears the profile.
  const currentGrantSchools = profile ? grantSchools : [];
  const getCurrentOrganizationId = () => currentSchoolOf(profile, currentGrantSchools);
  // Legacy alias — same value, kept until callers move to
  // getCurrentOrganizationId.
  const getCurrentSchoolId = getCurrentOrganizationId;
  const getCurrentUserRoles = () => roles;

  const value: AuthContextType = {
    user,
    session,
    profile,
    roles,
    grantSchools: currentGrantSchools,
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
