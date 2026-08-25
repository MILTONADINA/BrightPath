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
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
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
import { signUpUser, signInUser, signOutUser } from "./auth-helpers";
import { trackEvent } from "@/lib/posthog";

// Re-export types for consumers that import from AuthContext
export type { Profile, UserRole, TenantSetupData, AuthContextType };

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // useNavigate is safe here because AuthProvider is rendered inside BrowserRouter in App.tsx
  // This is guaranteed by the component tree: BrowserRouter > ErrorBoundary > AuthProvider
  const navigate = useNavigate();

  // AuthProvider is rendered inside QueryClientProvider (App.tsx), so the
  // app-wide query cache is reachable here for the logout flush below.
  const queryClient = useQueryClient();

  // Rate limiter for login attempts: 5 attempts per 15 minutes
  const loginRateLimiter = new RateLimiter("login", 5, 15 * 60 * 1000);

  // Profile + roles fetching (extracted)
  const { fetchUserData, invalidateUserDataRequests } = useProfileManager({
    user,
    setProfile,
    setRoles,
    setUser,
    setSession,
    setIsLoading,
    navigate,
  });

  // Session lifecycle management (extracted)
  const { createSafetyTimeout } = useSessionManager({
    setUser,
    setSession,
    setProfile,
    setRoles,
    setIsLoading,
    invalidateUserData: invalidateUserDataRequests,
    fetchUserData,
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
    const result = await signInUser(identifier, password, loginRateLimiter);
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
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
    navigate("/", { replace: true });
  };

  const refreshToken = async () => {
    try {
      const { error } = await supabase.auth.refreshSession();
      if (error) throw error;
    } catch (error) {
      prodConsole.error("Error refreshing token:", error);
      await signOut();
    }
  };

  // Public method to refresh user profile and roles data
  const refreshUserData = async () => {
    let userId = user?.id;

    if (!userId) {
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

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
