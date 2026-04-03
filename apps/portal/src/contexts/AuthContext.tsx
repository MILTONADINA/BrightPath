/**
 * Authentication Flow (audited 2026-03-28)
 *
 * 1. User submits email/username + password on /auth page
 * 2. If username, resolves to email via backendApi.get('/auth/resolve-username/:username')
 * 3. Calls supabase.auth.signInWithPassword({ email, password })
 * 4. Supabase returns a Session (JWT stored in Supabase's own managed storage —
 *    NOT raw localStorage. Supabase JS SDK handles token persistence internally.)
 * 5. onAuthStateChange fires → fetchUserData(userId) called
 * 6. fetchUserData calls backendApi.get('/users/me/profile') and backendApi.get('/auth/roles')
 *    — both use the JWT (no userId in URL); interceptor attaches token automatically
 * 7. On 401 response, backend-api-client.ts refreshes the session via
 *    supabase.auth.refreshSession() and retries the request once
 * 8. Profile + roles are set in React state, isLoading becomes false
 * 9. ProtectedRoute renders the dashboard
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  ReactNode,
} from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { RateLimiter } from "@/lib/rate-limiter";
import { prodConsole } from "@/lib/production-logger";
import {
  logLoginSuccess,
  logLoginFailure,
  logLogout,
} from "@/lib/auth/securityAuditLogger";
import { useNavigate } from "react-router-dom";
import { backendApi } from "@/lib/api/backendApi";

import type { Profile, UserRole, TenantSetupData, AuthContextType } from "./auth-types";
import { checkHasRole, checkHasAnyRole, checkHasPermission, getRoleHierarchyLevel } from "./auth-utils";
import { useProfileManager } from "./useProfileManager";
import { useSessionManager } from "./useSessionManager";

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

  // Rate limiter for login attempts: 5 attempts per 15 minutes
  const loginRateLimiter = new RateLimiter("login", 5, 15 * 60 * 1000);

  // Profile + roles fetching (extracted)
  const { fetchUserData } = useProfileManager({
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
    setIsLoading,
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
  ): Promise<{ error: Error | null }> => {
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
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          const { error: loginErr } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (loginErr)
            return { session: null as Session | null, error: loginErr };
          const { data: data2 } = await supabase.auth.getSession();
          return { session: data2.session, error: null };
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
        const errorMsg = err instanceof Error ? err.message : (err as {response?: {data?: {message?: string}}})?.response?.data?.message || 'Unknown error';
        return { error: new Error(errorMsg) };
      }

      return { error: null };
    } catch (error) {
      return {
        error: error instanceof Error ? error : new Error(String(error)),
      };
    }
  };

  const signIn = async (
    identifier: string,
    password: string
  ): Promise<{ error: Error | null }> => {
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

    // Check if identifier is email or username
    const isEmail = identifier.includes("@");
    let email = identifier;

    // If username, look up email via backend API
    if (!isEmail) {
      try {
        const { data: resolved } = await backendApi.get<{ email: string }>(
          `/auth/resolve-username/${encodeURIComponent(identifier.toLowerCase())}`
        );

        if (resolved?.email) {
          email = resolved.email;
        }
      } catch {
        prodConsole.debug("Username lookup skipped");
      }
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error) {
      // Update last reauth timestamp via backend
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          await backendApi.post("/auth/update-reauth-timestamp", {
            userId: user.id,
          }).catch(() => {
            prodConsole.debug("Reauth timestamp update skipped");
          });

          // Log successful login
          await logLoginSuccess(user.id);
        }
      } catch {
        prodConsole.debug("Post-login update skipped");
      }

      // Reset rate limit on successful login
      await loginRateLimiter.reset(identifierKey);
    } else {
      // Log failed login attempt
      await logLoginFailure(identifier, error.message);
    }

    return { error: error ? new Error(error.message) : null };
  };

  const signOut = async () => {
    // Log logout before signing out
    if (user?.id) {
      await logLogout(user.id, "User initiated logout");
    }

    // Clear CSRF token
    const { clearCSRFToken } = await import("@/lib/csrf");
    await clearCSRFToken();

    // Sign out from Supabase
    try {
      await supabase.auth.signOut();
    } catch (error) {
      prodConsole.error("Error signing out:", error);
    } finally {
      setUser(null);
      setSession(null);
      setProfile(null);
      setRoles([]);
      navigate("/", { replace: true });
    }
  };

  const refreshToken = async () => {
    try {
      await supabase.auth.refreshSession();
    } catch (error) {
      prodConsole.error("Error refreshing token:", error);
      await signOut();
    }
  };

  // Public method to refresh user profile and roles data
  const refreshUserData = async () => {
    let userId = user?.id;

    if (!userId) {
      const { data: sessionData } = await supabase.auth.getSession();
      userId = sessionData?.session?.user?.id;
    }

    if (userId) {
      setIsLoading(true);
      await fetchUserData(userId);
    }
  };

  // Role/permission helpers delegating to pure functions
  const hasRole = (role: string) => checkHasRole(roles, role);
  const hasAnyRole = (roleList: string[]) => checkHasAnyRole(roles, roleList);
  const hasPermission = (permission: string) => checkHasPermission(roles, permission);
  const getRoleHierarchy = () => getRoleHierarchyLevel(roles);
  const getCurrentTenantId = () => profile?.tenant_id ?? null;
  const getCurrentSchoolId = () => profile?.school_id ?? null;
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
    getRoleHierarchy,
    getCurrentTenantId,
    getCurrentSchoolId,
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
