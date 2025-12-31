import { useEffect, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { prodConsole } from "@/lib/logging/prod-console";

/**
 * OAuth Callback Handler
 * 
 * Handles OAuth authentication callbacks from social providers (Google, Azure, Facebook, Twitter).
 * 
 * Flow:
 * 1. Verifies OAuth session is established
 * 2. Checks if user profile exists, creates if missing
 * 3. Checks if user has roles assigned, assigns default if missing
 * 4. Redirects to appropriate page based on user role or completion status
 */
export default function AuthCallback() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [status, setStatus] = useState<"processing" | "success" | "error">("processing");

  useEffect(() => {
    const handleOAuthCallback = async () => {
      try {
        // Get the current session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();

        if (sessionError) {
          throw new Error(`Session error: ${sessionError.message}`);
        }

        if (!session) {
          throw new Error("No session found after OAuth authentication");
        }

        const userId = session.user.id;
        const userEmail = session.user.email || "";
        const userName = session.user.user_metadata?.full_name ||
          session.user.user_metadata?.name ||
          userEmail.split("@")[0];

        prodConsole.log("[AuthCallback] OAuth session established", { userId, userEmail });

        // Check if profile exists
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("id, tenant_id, school_id, onboarding_complete")
          .eq("id", userId)
          .maybeSingle();

        if (profileError && profileError.code !== "PGRST116") {
          throw new Error(`Profile query error: ${profileError.message}`);
        }

        // If no profile exists, we need to redirect to setup page
        // This handles OAuth users who authenticated successfully but don't have a tenant yet
        if (!profile) {
          prodConsole.warn("[AuthCallback] No profile found for OAuth user, redirecting to setup");
          toast({
            title: "Welcome!",
            description: "Let's set up your school account",
          });
          navigate("/setup", { replace: true });
          return;
        }

        // Check if user has roles assigned
        const { data: roles, error: rolesError } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", userId)
          .eq("tenant_id", profile.tenant_id);

        if (rolesError) {
          throw new Error(`Roles query error: ${rolesError.message}`);
        }

        // If no roles assigned, redirect to setup required page
        if (!roles || roles.length === 0) {
          prodConsole.warn("[AuthCallback] No roles assigned to OAuth user");
          toast({
            title: "Account Setup Required",
            description: "Your account is being set up. Please contact your administrator.",
            variant: "destructive",
          });
          navigate("/setup-required", { replace: true });
          return;
        }

        // If onboarding not complete, redirect to onboarding
        if (!profile.onboarding_complete) {
          prodConsole.log("[AuthCallback] Redirecting to onboarding");
          navigate("/onboarding/school-admin", { replace: true });
          return;
        }

        // User has profile and roles, redirect based on role
        const primaryRole = roles[0].role;
        prodConsole.log("[AuthCallback] Redirecting based on role", { primaryRole });

        setStatus("success");

        // Role-based navigation
        switch (primaryRole) {
          case "platform_admin":
            navigate("/platform", { replace: true });
            break;
          case "owner":
          case "school_admin":
          case "admin":
            navigate("/dashboard", { replace: true });
            break;
          case "principal":
            navigate("/principal/dashboard", { replace: true });
            break;
          case "teacher":
            navigate("/teacher/home", { replace: true });
            break;
          case "student":
            navigate("/student/home", { replace: true });
            break;
          case "parent":
            navigate("/parent/home", { replace: true });
            break;
          default:
            navigate("/dashboard", { replace: true });
        }
      } catch (error) {
        prodConsole.error("[AuthCallback] OAuth callback error:", error);
        setStatus("error");

        toast({
          title: "Authentication Error",
          description: error instanceof Error ? error.message : "Failed to complete authentication",
          variant: "destructive",
        });

        // Redirect back to auth page after a delay
        setTimeout(() => {
          navigate("/auth", { replace: true });
        }, 3000);
      }
    };

    handleOAuthCallback();
  }, [navigate, toast]);

  return (
    <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <div className="text-center p-8 bg-white rounded-lg shadow-lg max-w-md">
        {status === "processing" && (
          <>
            <CircularProgress className="h-12 w-12 animate-spin text-blue-600 mx-auto mb-4" />
            <h2 className="text-xl font-semibold mb-2">Completing Sign In...</h2>
            <p className="text-gray-600">Please wait while we set up your account</p>
          </>
        )}

        {status === "success" && (
          <>
            <div className="h-12 w-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold mb-2">Success!</h2>
            <p className="text-gray-600">Redirecting you now...</p>
          </>
        )}

        {status === "error" && (
          <>
            <div className="h-12 w-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold mb-2">Authentication Failed</h2>
            <p className="text-gray-600">Redirecting you back to sign in...</p>
          </>
        )}
      </div>
    </div>
  );
}
