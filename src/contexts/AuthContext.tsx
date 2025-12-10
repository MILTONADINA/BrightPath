/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { RateLimiter } from "@/lib/rate-limiter";
import { prodConsole } from "@/lib/production-logger";
import { ROLE_HIERARCHY, PERMISSIONS } from "@/lib/rbac-constants";
import {
  logLoginSuccess,
  logLoginFailure,
  logLogout,
} from "@/lib/auth/securityAuditLogger";
import { useNavigate } from "react-router-dom";

interface Profile {
  id: string;
  tenant_id: string;
  school_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  status?: "invited" | "active" | "suspended" | "archived";
  archived_at?: string | null;
}

interface UserRole {
  role:
    | "platform_admin"
    | "owner"
    | "school_admin"
    | "admin"
    | "principal"
    | "exam_officer"
    | "finance"
    | "teacher"
    | "student"
    | "parent"
    | "hod"
    | "librarian";
}

interface TenantSetupData {
  schoolName: string;
  countryCode: string;
  currency: string;
  schoolType: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: UserRole[];
  isLoading: boolean;
  signUp: (
    email: string,
    password: string,
    fullName: string,
    tenantData: TenantSetupData
  ) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshToken: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
  hasPermission: (permission: string) => boolean;
  getRoleHierarchy: () => number;
  getCurrentTenantId: () => string | null;
  getCurrentSchoolId: () => string | null;
  getCurrentUserRoles: () => UserRole[];
}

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

  // Wrap fetchUserData in useCallback to stabilize reference and fix dependency issues
  const fetchUserData = useCallback(
    async (userId: string) => {
      try {
        // Fetch profile with explicit columns (security: avoid SELECT *)
        const { data: profileData, error: profileError } = await supabase
          .from("profiles")
          .select(
            `
          id,
          tenant_id,
          school_id,
          full_name,
          email,
          phone,
          gender,
          avatar_url,
          status,
          archived_at,
          created_at
        `
          )
          .eq("id", userId)
          .maybeSingle();

        // Handle profile errors gracefully
        // PGRST116 = no rows found (expected for new users)
        // 500 errors = RLS/database issue (log but don't block)
        if (profileError) {
          // Only log non-expected errors (not "no rows found")
          if (
            profileError.code !== "PGRST116" &&
            profileError.code !== "42P01"
          ) {
            prodConsole.error("Failed to fetch user profile:", {
              code: profileError.code,
              message: profileError.message,
              details: profileError.details,
              hint: profileError.hint,
            });
          }
          // Set profile to null for new users or on error
          setProfile(null);
        } else if (profileData) {
          // Check user status - prevent suspended/archived users from accessing
          if (profileData.status === "suspended") {
            prodConsole.warn("User account is suspended:", userId);
            // Sign out suspended user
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
            // Sign out archived user
            await supabase.auth.signOut();
            setUser(null);
            setSession(null);
            setProfile(null);
            setRoles([]);
            navigate("/auth?error=archived");
            return;
          }

          // If status is 'invited', allow access but may need to complete activation
          // (This is handled by ProtectedRoute checking email verification)
          setProfile(profileData);
        }

        // Fetch roles - handle gracefully if user has no roles yet
        const { data: rolesData, error: rolesError } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userId);

        if (rolesError) {
          // Only log non-expected errors (empty result is OK for new users)
          if (rolesError.code !== "PGRST116" && rolesError.code !== "42P01") {
            prodConsole.error("Failed to fetch user roles:", {
              code: rolesError.code,
              message: rolesError.message,
              details: rolesError.details,
              hint: rolesError.hint,
            });
          }
          // Set empty roles array for new users or on error
          setRoles([]);
        } else {
          // Normalize roles preserving all roles without aliasing
          // Vendor role is kept separate from platform_admin for proper access control
          const normalized: UserRole[] = [];
          (rolesData || []).forEach((r: { role?: string }) => {
            const raw = String(r.role || "");
            if (raw) {
              normalized.push({ role: raw as UserRole["role"] });
            }
          });
          setRoles(normalized);
        }
      } catch (error) {
        // Catch any unexpected errors and handle gracefully
        prodConsole.error("Error fetching user data:", error);
        setProfile(null);
        setRoles([]);
      } finally {
        setIsLoading(false);
      }
    },
    [navigate]
  ); // Include navigate in deps

  useEffect(() => {
    let isMounted = true;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    // Set up auth state listener FIRST
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!isMounted) return;

      // Only synchronous state updates here to prevent deadlock
      setSession(session);
      setUser(session?.user ?? null);

      // Defer Supabase calls with setTimeout to prevent blocking auth refresh
      if (session?.user) {
        timeoutId = setTimeout(() => {
          if (isMounted) {
            fetchUserData(session.user.id).catch((error) => {
              // Silently handle fetch errors to prevent console errors
              if (isMounted) {
                prodConsole.error(
                  "[AuthContext] Failed to fetch user data:",
                  error
                );
              }
            });
          }
        }, 0);
      } else {
        setProfile(null);
        setRoles([]);
        setIsLoading(false);
      }
    });

    // THEN check for existing session
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (!isMounted) return;

        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          fetchUserData(session.user.id).catch((error) => {
            // Silently handle fetch errors to prevent console errors
            if (isMounted) {
              prodConsole.error(
                "[AuthContext] Failed to fetch user data:",
                error
              );
              setIsLoading(false);
            }
          });
        } else {
          setIsLoading(false);
        }
      })
      .catch((error) => {
        if (!isMounted) return;
        prodConsole.error("Error getting session:", error);
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
    };
  }, [fetchUserData]); // Include fetchUserData in dependencies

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
      const { error: initError } = await supabase.rpc(
        "initialize_tenant_for_signup",
        {
          p_school_name: tenantData.schoolName,
          p_country_code: tenantData.countryCode,
          p_currency: tenantData.currency,
          p_school_type: tenantData.schoolType,
          p_full_name: fullName,
          p_email: email,
        }
      );

      if (initError) return { error: new Error(initError.message) };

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

    // If username, look up email
    if (!isEmail) {
      try {
        const { data: identity } = await supabase
          .from("user_identity")
          .select("user_id")
          .eq("canonical_username", identifier.toLowerCase())
          .maybeSingle();

        if (identity && typeof identity === "object" && "user_id" in identity) {
          const userId = (identity as { user_id: string }).user_id;
          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("email")
            .eq("id", userId)
            .maybeSingle();

          if (profileError) {
            prodConsole.error(
              "Failed to fetch profile email for username lookup:",
              profileError
            );
          } else if (profile?.email) {
            email = profile.email;
          }
        }
      } catch (err) {
        // user_identity table doesn't exist, skip username lookup
        prodConsole.debug("Username lookup skipped - table not found");
      }
    }

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error) {
      // Update last reauth timestamp (if table exists)
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          await supabase
            .from("user_identity")
            .update({ last_reauth_at: new Date().toISOString() })
            .eq("user_id", user.id);

          // Log successful login
          await logLoginSuccess(user.id);
        }
      } catch (err) {
        // user_identity table doesn't exist, skip
        prodConsole.debug("Reauth timestamp update skipped");
      }

      // Reset rate limit on successful login
      await loginRateLimiter.reset(identifierKey);
      // Don't navigate here - let Auth page handle routing after state updates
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
      // Redirect to home page after sign out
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
  // Use this after operations that modify the profile/roles in the database
  const refreshUserData = async () => {
    // First try to use context user, then fall back to session
    let userId = user?.id;

    if (!userId) {
      // If context user is not set, get from current session
      const { data: sessionData } = await supabase.auth.getSession();
      userId = sessionData?.session?.user?.id;
    }

    if (userId) {
      setIsLoading(true);
      await fetchUserData(userId);
    }
  };

  const hasRole = (role: string) => {
    return roles.some((r) => r.role === role);
  };

  const hasAnyRole = (roleList: string[]) => {
    return roles.some((r) => roleList.includes(r.role));
  };

  const hasPermission = (permission: string) => {
    // Admins and platform admins have all permissions
    if (hasRole("admin") || hasRole("platform_admin") || hasRole("owner")) {
      return true;
    }

    // Role-based permission mapping
    const rolePermissions = PERMISSIONS;

    return roles.some((r) => {
      const perms = rolePermissions[r.role] || [];
      return perms.includes(permission);
    });
  };

  const getRoleHierarchy = () => {
    const hierarchyLevels = ROLE_HIERARCHY;

    return Math.max(...roles.map((r) => hierarchyLevels[r.role] || 0));
  };

  const getCurrentTenantId = () => {
    return profile?.tenant_id ?? null;
  };

  const getCurrentSchoolId = () => {
    return profile?.school_id ?? null;
  };

  const getCurrentUserRoles = () => {
    return roles;
  };

  const value = {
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
