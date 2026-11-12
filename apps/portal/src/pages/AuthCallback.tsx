import { useEffect, useState } from "react";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate } from "react-router-dom";
import { isProviderAuthForbidden } from "@/lib/web-session/session-mode";
import { SessionNoticePage } from "@/lib/web-session/SessionNotice";
import { supabase } from "@/lib/auth/supabase-client";
import { fetchUserProfile, getUserRolesForOAuthCallback } from "@/lib/api/auth";
import { useToast } from "@/hooks/useToast";
import { prodConsole } from "@/lib/logging/prod-console";
import { backendApi } from "@/lib/api/backend-api-client";
import { Box } from "@mui/material";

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
function LegacyAuthCallback() {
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
        const _userName = session.user.user_metadata?.full_name ||
          session.user.user_metadata?.name ||
          userEmail.split("@")[0];

        prodConsole.log("[AuthCallback] OAuth session established", { userId, userEmail });

        // Password sign-ins register their Supabase session_id through this
        // self-service endpoint. OAuth must do the same or the device is absent
        // from the session inventory and cannot be revoked individually.
        try {
          await backendApi.post("/auth/session/login");
        } catch (trackingError) {
          // Authentication has already succeeded. Keep registration best-effort
          // so a transient API outage cannot strand users on the callback page.
          prodConsole.warn(
            "[AuthCallback] OAuth session tracking skipped",
            trackingError,
          );
        }

        // Check if profile exists via API
        const profile = await fetchUserProfile(userId);

        // If no profile exists, redirect to school signup
        if (!profile) {
          prodConsole.warn("[AuthCallback] No profile found for OAuth user, redirecting to signup");
          toast({
            title: "Welcome!",
            description: "Let's set up your school account",
          });
          void navigate("/school-admin/signup", { replace: true });
          return;
        }

        // If no tenant_id, redirect to school signup to complete setup
        if (!profile.tenant_id) {
          prodConsole.warn("[AuthCallback] No tenant for OAuth user, redirecting to signup");
          toast({
            title: "Welcome!",
            description: "Let's finish setting up your school",
          });
          void navigate("/school-admin/signup", { replace: true });
          return;
        }

        // Check if user has roles assigned via API
        const roles = await getUserRolesForOAuthCallback(userId, profile.tenant_id);

        // If no roles assigned, redirect to setup required page
        if (!roles || roles.length === 0) {
          prodConsole.warn("[AuthCallback] No roles assigned to OAuth user");
          toast({
            title: "Account Setup Required",
            description: "Your account is being set up. Please contact your administrator.",
            variant: "destructive",
          });
          void navigate("/setup-required", { replace: true });
          return;
        }

        // User has profile and roles, redirect based on role
        const primaryRole = roles[0].role;
        prodConsole.log("[AuthCallback] Redirecting based on role", { primaryRole });

        setStatus("success");

        // Role-based navigation
        switch (primaryRole) {
          case "platform_admin":
            void navigate("/platform-admin/dashboard", { replace: true });
            break;
          case "owner":
          case "school_admin":
          case "admin":
            void navigate("/dashboard", { replace: true });
            break;
          case "principal":
            void navigate("/principal/dashboard", { replace: true });
            break;
          case "teacher":
            void navigate("/teacher/home", { replace: true });
            break;
          case "student":
            void navigate("/student/home", { replace: true });
            break;
          case "parent":
            void navigate("/parent/home", { replace: true });
            break;
          default:
            void navigate("/dashboard", { replace: true });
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
          void navigate("/auth", { replace: true }); // navigate result is handled by the router
        }, 3000);
      }
    };

    void handleOAuthCallback(); // handleOAuthCallback catches its own errors
  }, [navigate, toast]);

  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
      <Box sx={{ textAlign: 'center', p: 4, bgcolor: 'background.paper', borderRadius: '8px', boxShadow: 3, maxWidth: '28rem' }}>
        {status === "processing" && (
          <>
            <CircularProgress size={48} sx={{ color: 'primary.main', mx: 'auto', mb: 2 }} />
            <Box component="h2" sx={{ fontSize: '1.25rem', fontWeight: 600, mb: 1 }}>Completing Sign In...</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Please wait while we set up your account</Box>
          </>
        )}

        {status === "success" && (
          <>
            <Box sx={{ height: '48px', width: '48px', bgcolor: 'success.light', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 2 }}>
              <Box component="svg" sx={{ height: 24, width: 24, color: 'green' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </Box>
            </Box>
            <Box component="h2" sx={{ fontSize: '1.25rem', fontWeight: 600, mb: 1 }}>Success!</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Redirecting you now...</Box>
          </>
        )}

        {status === "error" && (
          <>
            <Box sx={{ height: '48px', width: '48px', bgcolor: 'error.light', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto', mb: 2 }}>
              <Box component="svg" sx={{ height: 24, width: 24, color: 'red' }} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </Box>
            </Box>
            <Box component="h2" sx={{ fontSize: '1.25rem', fontWeight: 600, mb: 1 }}>Authentication Failed</Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>Redirecting you back to sign in...</Box>
          </>
        )}
      </Box>
    </Box>
  );
}

/**
 * Feature 42 FR-002 / OWNER-IDENTITY-001: OAuth is off and the portal never
 * reads a provider session, so outside the non-production legacy mode this
 * callback performs no provider call and sends the user to the password
 * sign-in page.
 */
export default function AuthCallback() {
  const navigate = useNavigate();
  if (isProviderAuthForbidden()) {
    return (
      <SessionNoticePage
        kind="oauthDisabled"
        actionLabel="Go to sign in"
        onAction={() => { void navigate("/auth", { replace: true }); }}
      />
    );
  }
  return <LegacyAuthCallback />;
}
