import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import { RateLimiter } from "@/lib/rate-limiter";
import { prodConsole } from "@/lib/production-logger";

interface Profile {
  id: string;
  tenant_id: string;
  school_id: string | null;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
}

interface UserRole {
  role: "platform_admin" | "owner" | "school_admin" | "admin" | "principal" | "exam_officer" | "finance" | "teacher" | "student" | "parent" | "hod" | "librarian";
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
  signUp: (email: string, password: string, fullName: string, tenantData: TenantSetupData) => Promise<{ error: unknown }>;
  signIn: (email: string, password: string) => Promise<{ error: unknown }>;
  signOut: () => Promise<void>;
  hasRole: (role: string) => boolean;
  hasAnyRole: (roles: string[]) => boolean;
  hasPermission: (permission: string) => boolean;
  getRoleHierarchy: () => number;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  
  // Rate limiter for login attempts: 5 attempts per 15 minutes
  const loginRateLimiter = new RateLimiter('login', 5, 15 * 60 * 1000);

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // Only synchronous state updates here to prevent deadlock
        setSession(session);
        setUser(session?.user ?? null);

        // Defer Supabase calls with setTimeout to prevent blocking auth refresh
        if (session?.user) {
          setTimeout(() => {
            fetchUserData(session.user.id);
          }, 0);
        } else {
          setProfile(null);
          setRoles([]);
          setIsLoading(false);
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        fetchUserData(session.user.id);
      } else {
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchUserData = async (userId: string) => {
    try {
      // Fetch profile with explicit columns (security: avoid SELECT *)
      const { data: profileData, error: profileError} = await supabase
        .from("profiles")
        .select(`
          id,
          tenant_id,
          school_id,
          full_name,
          email,
          phone,
          gender,
          avatar_url,
          created_at
        `)
        .eq("id", userId)
        .maybeSingle();

      if (profileError) {
        const { prodConsole } = await import('@/lib/production-logger');
        prodConsole.error('Failed to fetch user profile:', profileError);
        setProfile(null);
      } else {
        setProfile(profileData);
      }

      // Fetch roles
      const { data: rolesData, error: rolesError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId);

      if (rolesError) {
        const { prodConsole } = await import('@/lib/production-logger');
        prodConsole.error('Failed to fetch user roles:', rolesError);
        setRoles([]);
      } else {
        // Normalize roles preserving 'owner' and adding backward-compatible aliases
        const normalized: UserRole[] = [];
        (rolesData || []).forEach((r: any) => {
          const raw = String(r.role);
          if (raw === 'vendor') {
            normalized.push({ role: 'platform_admin' });
          } else {
            normalized.push({ role: raw as unknown as UserRole['role'] });
          }
          // Ensure owners inherit school_admin capabilities
          if (raw === 'owner') {
            normalized.push({ role: 'school_admin' });
          }
        });
        setRoles(normalized);
      }
    } catch (error) {
      const { prodConsole } = await import('@/lib/production-logger');
      prodConsole.error('Error fetching user data:', error);
      setProfile(null);
      setRoles([]);
    } finally {
      setIsLoading(false);
    }
  };

  const signUp = async (email: string, password: string, fullName: string, tenantData: TenantSetupData) => {
    try {
      // Sign up user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });

      // If already registered, try logging in to proceed with setup
      if (authError) {
        const msg = authError.message?.toLowerCase() || "";
        const status = ('status' in authError && typeof authError.status === 'number') ? authError.status : null;
        if (msg.includes("already") || status === 422) {
          const { error: loginErr } = await supabase.auth.signInWithPassword({ email, password });
          if (loginErr) return { error: authError };
        } else {
          return { error: authError };
        }
      }

      // Ensure we have a session before initializing (RPC requires auth)
      const getOrCreateSession = async () => {
        const { data } = await supabase.auth.getSession();
        if (!data.session) {
          const { error: loginErr } = await supabase.auth.signInWithPassword({ email, password });
          if (loginErr) return { session: null as Session | null, error: loginErr };
          const { data: data2 } = await supabase.auth.getSession();
          return { session: data2.session, error: null };
        }
        return { session: data.session, error: null };
      };

      const { session: activeSession, error: sessionError } = await getOrCreateSession();
      if (sessionError || !activeSession) {
        return { error: sessionError || new Error("Failed to create session after signup") };
      }

      // Initialize tenant, school, profile, admin role (idempotent)
      const { error: initError } = await supabase.rpc('initialize_tenant_for_signup', {
        p_school_name: tenantData.schoolName,
        p_country_code: tenantData.countryCode,
        p_currency: tenantData.currency,
        p_school_type: tenantData.schoolType,
        p_full_name: fullName,
        p_email: email,
      });

      if (initError) return { error: initError };

      return { error: null };
    } catch (error) {
      return { error };
    }
  };

  const signIn = async (identifier: string, password: string) => {
    const identifierKey = identifier.toLowerCase();
    
    // Check rate limit
    const rateLimitResult = await loginRateLimiter.isAllowed(identifierKey);
    if (!rateLimitResult.allowed) {
      return { 
        error: new Error("Too many login attempts. Please try again in 15 minutes.")
      };
    }

    // Check if identifier is email or username
    const isEmail = identifier.includes('@');
    let email = identifier;

    // If username, look up email
    if (!isEmail) {
      try {
        const { data: identity } = await (supabase as any)
          .from('user_identity')
          .select('user_id')
          .eq('canonical_username', identifier.toLowerCase())
          .maybeSingle();

        if (identity) {
          const { data: profile } = await supabase
            .from('profiles')
            .select('email')
            .eq('id', identity.user_id)
            .single();

          if (profile?.email) {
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
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await (supabase as any)
            .from('user_identity')
            .update({ last_reauth_at: new Date().toISOString() })
            .eq('user_id', user.id);
        }
      } catch (err) {
        // user_identity table doesn't exist, skip
        prodConsole.debug("Reauth timestamp update skipped");
      }
      
      // Reset rate limit on successful login
      await loginRateLimiter.reset(identifierKey);
      // Don't navigate here - let Auth page handle routing after state updates
    }

    return { error: error || null };
  };

  const signOut = async () => {
    // Clear CSRF token
    const { clearCSRFToken } = await import('@/lib/csrf');
    await clearCSRFToken();
    
    // Sign out from Supabase
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setProfile(null);
    setRoles([]);
    navigate("/");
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
    const rolePermissions: Record<string, string[]> = {
      principal: ["view_schools", "manage_academic_years", "manage_programs", "view_students", "release_grades", "view_analytics", "send_communications"],
      exam_officer: ["manage_assessments", "verify_grades_exam", "view_grades", "view_students", "view_academic_setup", "view_analytics"],
      hod: ["verify_grades_hod", "manage_department_data", "view_staff", "view_grades", "view_academic_setup", "department_communications"],
      finance: ["manage_fee_profiles", "create_invoices", "record_payments", "view_financial_data", "view_students"],
      teacher: ["mark_attendance", "enter_grades", "create_assessments", "manage_courses", "view_students", "view_timetable", "send_communications", "view_limited_analytics"],
      parent: ["view_own_student_data", "view_own_grades", "view_own_attendance", "view_own_fees", "view_communications", "limited_communication"],
      student: ["view_own_student_data", "view_own_grades", "view_own_attendance", "view_own_fees", "view_timetable", "view_communications"],
    };

    return roles.some((r) => {
      const perms = rolePermissions[r.role] || [];
      return perms.includes(permission);
    });
  };

  const getRoleHierarchy = () => {
    const hierarchyLevels: Record<string, number> = {
      platform_admin: 11,
      owner: 10,
      admin: 9,
      principal: 8,
      exam_officer: 7,
      hod: 7,
      finance: 6,
      teacher: 5,
      parent: 3,
      student: 2,
    };

    return Math.max(...roles.map((r) => hierarchyLevels[r.role] || 0));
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
    hasRole,
    hasAnyRole,
    hasPermission,
    getRoleHierarchy,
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
