import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";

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
  role: "admin" | "principal" | "exam_officer" | "finance" | "teacher" | "student" | "parent" | "owner" | "hod" | "vendor";
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  roles: UserRole[];
  isLoading: boolean;
  signUp: (email: string, password: string, fullName: string, tenantData: any) => Promise<{ error: any }>;
  signIn: (email: string, password: string) => Promise<{ error: any }>;
  signOut: () => Promise<void>;
  hasRole: (role: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<UserRole[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log("Auth state changed:", event, session?.user?.id);
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          // Fetch profile and roles
          setTimeout(() => {
            fetchUserData(session.user.id);
          }, 0);
        } else {
          setProfile(null);
          setRoles([]);
        }
      }
    );

    // Check for existing session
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
      // Fetch profile
      const { data: profileData, error: profileError } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();

      if (profileError) {
        console.error("Error fetching profile:", profileError);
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
        console.error("Error fetching roles:", rolesError);
        setRoles([]);
      } else {
        setRoles(rolesData || []);
      }
    } catch (error) {
      console.error("Error fetching user data:", error);
      setProfile(null);
      setRoles([]);
    } finally {
      setIsLoading(false);
    }
  };

  const signUp = async (email: string, password: string, fullName: string, tenantData: any) => {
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
        const msg = (authError as any)?.message?.toLowerCase() || "";
        if (msg.includes("already") || (authError as any)?.status === 422) {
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
      console.error("Error during signup:", error);
      return { error };
    }
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (!error) {
      navigate("/dashboard");
    }

    return { error };
  };

  const signOut = async () => {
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
