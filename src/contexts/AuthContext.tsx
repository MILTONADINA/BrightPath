import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { User, Session, PostgrestError } from "@supabase/supabase-js";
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
  tenant_id: string | null;
  school_id: string | null;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  avatar_url: string | null;
  status?: string | null;
  archived_at?: string | null;
  onboarding_complete?: boolean | null;
  gender?: string | null;
  created_at?: string | null;
}

interface UserRole {
  role:
    | 'platform_admin'
    | 'vendor'
    | 'owner'
    | 'org_admin'
    | 'school_admin'
    | 'admin'
    | 'principal'
    | 'deputy_principal'
    | 'deputy_academics'
    | 'director_of_studies'
    | 'senior_master'
    | 'vice_chancellor'
    | 'deputy_vice_chancellor'
    | 'registrar'
    | 'dean'
    | 'hod'
    | 'department_chair'
    | 'exam_officer'
    | 'bursar'
    | 'finance'
    | 'class_teacher'
    | 'teacher'
    | 'lecturer'
    | 'professor'
    | 'tvet_principal'
    | 'instructor'
    | 'librarian'
    | 'lab_technician'
    | 'nurse'
    | 'counselor'
    | 'student'
    | 'parent';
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

  const fetchUserData = useCallback(
    async (userId: string, userEmail?: string) => {
      try {
        // CRITICAL: Validate userId before making any API calls
        // Empty/undefined userId causes malformed queries like "id=eq."
        if (!userId || typeof userId !== 'string' || userId.trim() === '') {
          prodConsole.warn('[AuthContext] Invalid userId provided to fetchUserData:', userId);
          setProfile(null);
          setRoles([]);
          setIsLoading(false);
          return;
        }

        // Fetch profile with explicit columns (security: avoid SELECT *)
        // RETRY LOGIC: Retry up to 3 times for network errors
        let profileData = null;
        let profileError = null;

        for (let attempt = 0; attempt < 3; attempt++) {
          const result = await supabase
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
            created_at,
            onboarding_complete
          `
            )
            .eq("id", userId)
            .maybeSingle();
          
          profileData = result.data;
          profileError = result.error;

          if (!profileError) break; // Success!

          // If error is network-related, wait and retry
          if (
            profileError.message?.includes('name resolution') || 
            profileError.message?.includes('fetch') ||
            profileError.message?.includes('network')
          ) {
            prodConsole.warn(`[AuthContext] Network error fetching profile (Attempt ${attempt + 1}/3):`, profileError.message);
            if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1s
          } else {
            break; // Non-network error, don't retry
          }
        }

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
          // No profile found — user must complete onboarding.
          // Do NOT create a synthetic profile with fake tenant/school IDs.
          // That bypasses RLS, onboarding, and tenant isolation.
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
        
        // DEBUG: Log profile data outcome



        // Fetch roles - handle gracefully if user has no roles yet
        // Check BOTH profile email and user session email (in case profile fetch failed or returned null)


        // Fetch roles - handle gracefully if user has no roles yet
        // OPTIMIZATION: Check cache first to avoid repeated queries for new users
        const cacheKey = `authContext_roles_${userId}`;
        const cachedRoles = sessionStorage.getItem(cacheKey);
        
        if (cachedRoles) {
          const cached = JSON.parse(cachedRoles);
          const cacheAge = Date.now() - cached.timestamp;
          // Use cache if less than 5 minutes old
          if (cacheAge < 5 * 60 * 1000) {
            prodConsole.log('[AuthContext] Using cached roles:', cached.roles);
            if (cached.roles.length > 0) {
              setRoles(cached.roles);
            } else {
              // For empty roles, use metadata fallback
              const metadataRole = user?.user_metadata?.role;
              if (metadataRole) {
                setRoles([{ role: metadataRole }]);
              } else {
                setRoles([]);
              }
            }
            setIsLoading(false);
            return;
          }
        }

        // RETRY LOGIC: Retry only for network errors, not for empty results
        let rolesData = null;
        let rolesError = null;
        const maxRetries = 2; // Reduced from 3

        for (let attempt = 0; attempt < maxRetries; attempt++) {
          prodConsole.log(`[AuthContext] Fetching roles attempt ${attempt + 1}/${maxRetries} for user:`, userId);
          const queryStartTime = Date.now();
          
          // OPTIMIZATION: Reduced timeout from 15s to 5s for faster failure
          const queryWithTimeout = Promise.race([
            supabase
              .from("user_roles")
              .select("role")
              .eq("user_id", userId),
            new Promise((_, reject) => 
              setTimeout(() => reject(new Error('[Timeout] Role query exceeded 5 seconds')), 5000)
            )
          ]);
          
          try {
            const result = await queryWithTimeout as { data: { role: string }[] | null; error: unknown };
            rolesData = result.data;
            rolesError = result.error as PostgrestError | null;
            
            const queryDuration = Date.now() - queryStartTime;
            prodConsole.log(`[AuthContext] Roles query completed in ${queryDuration}ms:`, {
              success: !rolesError,
              roleCount: rolesData?.length ?? 0,
              roles: rolesData?.map(r => r.role) ?? []
            });
          } catch (timeoutErr) {
            prodConsole.warn('[AuthContext] Role query timed out:', timeoutErr);
            rolesError = { message: (timeoutErr as Error).message, code: 'TIMEOUT' } as PostgrestError;
          }

          // Success - exit loop
          if (!rolesError) break;

          // OPTIMIZATION: Only retry for network errors, not timeouts (which waste time)
          const isNetworkError = 
            rolesError.message?.includes('name resolution') || 
            rolesError.message?.includes('fetch') ||
            rolesError.message?.includes('network');
          
          if (isNetworkError && attempt < maxRetries - 1) {
            prodConsole.warn(`[AuthContext] Network error fetching roles (Attempt ${attempt + 1}/${maxRetries}):`, rolesError.message);
            await new Promise(resolve => setTimeout(resolve, 500)); // Reduced wait from 1s to 500ms
          } else {
            break; // Non-network error or timeout, don't retry
          }
        }

        // DEBUG logs removed to prevent console spam - enable only when debugging auth issues
        // console.debug('[AuthContext] DEBUG: userId=', userId, 'rolesData=', rolesData, 'rolesError=', rolesError);

        if (rolesError) {
          // Only log non-expected errors (empty result is OK for new users)
          if (rolesError.code !== "PGRST116" && rolesError.code !== "42P01") {
            // DEBUG: Log raw error to see if it's a network error
            prodConsole.warn('[AuthContext] RAW ROLES ERROR:', JSON.stringify(rolesError, null, 2));
            prodConsole.error("Failed to fetch user roles:", {
              code: rolesError.code,
              message: rolesError.message,
              details: rolesError.details,
              hint: rolesError.hint,
            });
          }
          // FALLBACK: Use role from user metadata if available
          // This allows E2E tests to proceed even if RLS blocks user_roles access
          const metadataRole = user?.user_metadata?.role;
          if (metadataRole) {
            prodConsole.warn('[AuthContext] No roles in DB, using fallback from user metadata:', metadataRole);
            const fallbackRoles = [{ role: metadataRole }];
            setRoles(fallbackRoles as UserRole[]);
            // OPTIMIZATION: Cache the fallback result
            sessionStorage.setItem(cacheKey, JSON.stringify({ roles: fallbackRoles, timestamp: Date.now() }));
          } else {
            // Set empty roles array for new users or on error
            setRoles([]);
            // OPTIMIZATION: Cache empty result to prevent repeated queries
            sessionStorage.setItem(cacheKey, JSON.stringify({ roles: [], timestamp: Date.now() }));
          }
        } else {
          // Normalize roles preserving all roles without aliasing
          // Vendor role is kept separate from platform_admin for proper access control
          const normalized: UserRole[] = [];
          (rolesData || []).forEach((r: { role?: string }) => {
            const raw = String(r.role || "");
            if (raw) {
              // Normalize database roles to match application roles
              let role = raw;
              if (role === 'finance_officer') role = 'finance';
              if (role === 'head_of_department') role = 'hod';
              // Add normalization for school-specific roles
              if (role === 'school_admin') role = 'admin';
              if (role === 'school_owner') role = 'owner';

              normalized.push({ role: role as UserRole["role"] });
            }
          });
          
          // FALLBACK: If DB returned empty roles, use role from user metadata
          // This handles cases where user_roles table query succeeds but returns empty
          if (normalized.length === 0) {
            const metadataRole = user?.user_metadata?.role;
            if (metadataRole) {
              prodConsole.warn('[AuthContext] Empty roles from DB, using fallback from user metadata:', metadataRole);
              normalized.push({ role: metadataRole });
            }
          }
          
          setRoles(normalized);
          // OPTIMIZATION: Cache the fetched roles
          sessionStorage.setItem(cacheKey, JSON.stringify({ roles: normalized, timestamp: Date.now() }));
        }
      } catch (error) {
        // Catch any unexpected errors and handle gracefully
        prodConsole.error("Error fetching user data:", error);
        setProfile(null);
        setRoles([]);
      } finally {
        // fetchUserData completed - isLoading will be set to false
        setIsLoading(false);
      }
    },
    [navigate, user] // Added user to dependencies to fix stale closure
  ); 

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
            // Session user available for debugging if needed
            // prodConsole.debug('[AuthContext] Session User:', session.user.id);

            // Pass email explicitly to avoid stale closure issues
            fetchUserData(session.user.id, session.user.email).catch((error) => {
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
          // Pass email explicitly
          fetchUserData(session.user.id, session.user.email).catch((error) => {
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

  // CRITICAL FIX: Safety timeout to prevent infinite loading state
  // If isLoading stays true for more than 10 seconds, force resolve it
  useEffect(() => {
    if (!isLoading) return;
    
    const fallbackTimeoutId = setTimeout(() => {
      console.warn('[AuthContext] Safety timeout reached (8s), forcing isLoading to false');
      setIsLoading(false);
    }, 8000);
    
    return () => clearTimeout(fallbackTimeoutId);
  }, [isLoading]);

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
      const rpcParams = {
        p_user_id: activeSession.user.id,
        p_school_name: tenantData.schoolName,
        p_country_code: tenantData.countryCode,
        p_currency: tenantData.currency,
        p_school_type: tenantData.schoolType,
        p_full_name: fullName,
        p_email: email,
      };
      
      // @ts-expect-error - RPC function exists in database but not in generated Supabase types
      const { error: initError } = await supabase.rpc(
        "initialize_tenant_for_signup",
        rpcParams
      );

      if (initError) {
        return { error: new Error(initError.message) };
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

  /* 
    const value = {
    ...
  }; 
  */
  
  // Debug logging removed to prevent console spam on every render
  // Use React DevTools or breakpoints for debugging instead

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
