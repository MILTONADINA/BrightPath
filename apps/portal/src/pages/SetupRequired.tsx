import { useNavigate } from "react-router-dom";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import { useAuth } from "@/contexts/AuthContext";
import { fetchIncompleteOnboardingState } from "@/lib/api/settings";
import { Button } from "@/components/ui/button";
import { useEffect, useState, useRef } from "react";
import { prodConsole } from "@/lib/production-logger";
import Box from "@mui/material/Box";

/**
 * Setup Required Page
 * 
 * Checks if user has onboarding state for ANY persona and redirects to resume.
 * Only shows error if truly no onboarding process was started.
 */
export default function SetupRequired() {
  const navigate = useNavigate();
  const { signOut, user, profile } = useAuth();
  const [checking, setChecking] = useState(true);
  const [hasOnboardingState, setHasOnboardingState] = useState(false);
  const hasRedirected = useRef(false);

  // If the user already has a tenant_id, they don't belong on this page.
  // Redirect to dashboard immediately.
  useEffect(() => {
    if (!profile || hasRedirected.current) return;
    const hasTenantId = "tenant_id" in profile && !!profile.tenant_id;
    if (hasTenantId) {
      hasRedirected.current = true;
      prodConsole.log("[SetupRequired] User has tenant_id, redirecting to admin dashboard");
      navigate("/admin/dashboard", { replace: true });
    }
  }, [profile, navigate]);

  useEffect(() => {
    async function checkOnboardingState() {
      if (!user) {
        setChecking(false);
        return;
      }

      // If we already redirected due to tenant_id, skip the rest
      if (hasRedirected.current) return;

      // DEBUG: Trace execution
      prodConsole.log(`[SetupRequired] Checking state for user ${user.id}`);

      try {
        // Check if user has incomplete onboarding state for ANY persona
        const onboardingState = await fetchIncompleteOnboardingState();
        prodConsole.log(`[SetupRequired] Found state: ${JSON.stringify(onboardingState)}`);

        if (onboardingState) {
          // User started onboarding but didn't finish - redirect to resume
          setHasOnboardingState(true);
          const persona = onboardingState.persona || "school_admin";
          
          // Map database persona values to valid onboarding routes
          const personaToRoute: Record<string, string> = {
            'school_admin': 'school-admin',
            'school-admin': 'school-admin',
            'end_user': 'end-user',
            'end-user': 'end-user',
            'user': 'end-user',           // 'user' persona maps to end-user route
            'teacher': 'end-user',
            'student': 'end-user',
            'parent': 'end-user',
            'owner': 'school-admin',       // owners use school-admin flow
            'admin': 'school-admin',       // admins use school-admin flow
            'platform_admin': 'school-admin',
          };
          
          const routePersona = personaToRoute[persona] || persona.replace(/_/g, "-");
          
          prodConsole.log(`[SetupRequired] Persona: ${persona}, Route: /onboarding/${routePersona}`);
          
          setTimeout(() => {
            navigate(`/onboarding/${routePersona}`, { replace: true });
          }, 1000);
        } else {
          // No onboarding state - truly needs setup
          prodConsole.log(`[SetupRequired] No incomplete state found. Staying here.`);
          setHasOnboardingState(false);
          setChecking(false);
        }
      } catch (error) {
        prodConsole.error("Error checking onboarding state:", error);
        setChecking(false);
      }
    }

    checkOnboardingState();
  }, [user, navigate]);

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
  };

  const handleContactSupport = () => {
    window.location.href = "mailto:support@brightpath.school?subject=Account Setup Required";
  };

  // Show loading state while checking
  if (checking || hasOnboardingState) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 2 }}>
        <Box sx={{ maxWidth: '28rem', width: '100%', bgcolor: 'white', borderRadius: '8px', boxShadow: 4, p: 4 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <Box sx={{ height: '64px', width: '64px', bgcolor: 'blue.100', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
              <RefreshIcon sx={{ height: 32, width: 32, color: 'primary.main', animation: 'spin 1s linear infinite' }} />
            </Box>
            <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.primary', mb: 1.5 }}>
              {hasOnboardingState ? "Resuming Onboarding..." : "Checking Account Status..."}
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {hasOnboardingState
                ? "Redirecting you to continue your setup..."
                : "Please wait while we check your account setup..."}
            </Box>
          </Box>
        </Box>
      </Box>
    );
  }

  // Show error only if truly no onboarding was started
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 2, bgcolor: 'background.default' }}>
      <Box sx={{ maxWidth: '28rem', width: '100%', bgcolor: 'white', borderRadius: '8px', boxShadow: 4, p: 4 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          {/* Icon */}
          <Box sx={{ height: '64px', width: '64px', bgcolor: 'amber.100', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
            <ErrorIcon sx={{ height: 32, width: 32, color: 'warning.dark' }} />
          </Box>

          {/* Heading */}
          <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.primary', mb: 1.5 }}>
            Account Setup Required
          </Box>

          {/* Description */}
          <Box component="p" sx={{ color: 'text.secondary', mb: 1 }}>
            Your account has been created, but role assignment is still pending.
          </Box>
          <Box component="p" sx={{ color: 'text.secondary', mb: 4 }}>
            Please contact your school administrator or our support team to complete your account setup.
          </Box>

          {/* Actions */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, width: '100%' }}>
            <Button
              onClick={handleContactSupport}
              sx={{ width: '100%' }}
              size="lg"
            >
              <MailIcon sx={{ mr: 1, height: 20, width: 20 }} />
              Contact Support
            </Button>

            <Button
              onClick={handleLogout}
              variant="outline"
              sx={{ width: '100%' }}
              size="lg"
            >
              Sign Out
            </Button>
          </Box>

          {/* Additional Info */}
          <Box sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'gray.200', width: '100%' }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              If you believe this is an error, please contact us at{" "}
              <Box
                component="a"
                href="mailto:support@brightpath.school"
                sx={{ color: 'inherit', textDecoration: 'underline' }}
              >
                support@brightpath.school
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
