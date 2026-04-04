import { useNavigate } from "react-router-dom";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import SchoolIcon from "@mui/icons-material/School";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import { useAuth } from "@/contexts/AuthContext";
import { fetchIncompleteOnboardingState } from "@/lib/api/settings";
import { Button } from "@/components/ui/button";
import { useEffect, useState, useRef } from "react";
import { prodConsole } from "@/lib/production-logger";
import Box from "@mui/material/Box";

/**
 * Account diagnosis result determines which UI to show.
 *
 * - "has_tenant_and_roles" → redirect to dashboard (shouldn't stay here)
 * - "has_tenant_no_roles"  → admin issue: tenant exists but roles missing
 * - "no_tenant"            → signup failed halfway: offer to complete setup
 * - "has_onboarding_state" → incomplete onboarding: redirect to resume
 * - "checking"             → still loading
 */
type AccountDiagnosis =
  | "checking"
  | "has_tenant_and_roles"
  | "has_tenant_no_roles"
  | "no_tenant"
  | "has_onboarding_state";

export default function SetupRequired() {
  const navigate = useNavigate();
  const { signOut, user, profile, roles } = useAuth();
  const [diagnosis, setDiagnosis] = useState<AccountDiagnosis>("checking");
  const [checkTimedOut, setCheckTimedOut] = useState(false);
  const hasRedirected = useRef(false);

  // If the user already has a tenant_id AND roles, they don't belong on this page.
  // Redirect to dashboard immediately.
  useEffect(() => {
    if (!profile || hasRedirected.current) return;
    const hasTenantId = "tenant_id" in profile && !!profile.tenant_id;
    const hasRoles = roles && roles.length > 0;
    if (hasTenantId && hasRoles) {
      hasRedirected.current = true;
      prodConsole.log("[SetupRequired] User has tenant_id and roles, redirecting to admin dashboard");
      navigate("/admin/dashboard", { replace: true });
    }
  }, [profile, roles, navigate]);

  // 5-second timeout for the "checking" spinner
  useEffect(() => {
    if (diagnosis !== "checking") return;

    const timeoutId = setTimeout(() => {
      prodConsole.warn("[SetupRequired] Check timed out after 5s");
      setCheckTimedOut(true);
    }, 5000);

    return () => clearTimeout(timeoutId);
  }, [diagnosis]);

  useEffect(() => {
    async function checkOnboardingState() {
      if (!user) {
        setDiagnosis("no_tenant");
        return;
      }

      // If we already redirected due to tenant_id + roles, skip the rest
      if (hasRedirected.current) return;

      prodConsole.log(`[SetupRequired] Checking state for user ${user.id}`);

      // Check profile-level info first
      const hasTenantId = profile
        ? "tenant_id" in profile && !!profile.tenant_id
        : false;
      const hasUserRoles = roles && roles.length > 0;

      // Case 1: Has tenant AND roles → go to dashboard
      if (hasTenantId && hasUserRoles) {
        hasRedirected.current = true;
        prodConsole.log("[SetupRequired] Has tenant + roles, redirecting to dashboard");
        navigate("/admin/dashboard", { replace: true });
        return;
      }

      // Case 2: Has tenant but NO roles → admin/provisioning issue
      if (hasTenantId && !hasUserRoles) {
        prodConsole.log("[SetupRequired] Has tenant but no roles — admin issue");
        setDiagnosis("has_tenant_no_roles");
        return;
      }

      // Case 3: No tenant — check if there's incomplete onboarding state
      try {
        const onboardingState = await fetchIncompleteOnboardingState();
        prodConsole.log(`[SetupRequired] Found state: ${JSON.stringify(onboardingState)}`);

        if (onboardingState) {
          // User started onboarding but didn't finish - redirect to resume
          setDiagnosis("has_onboarding_state");
          const persona = onboardingState.persona || "school_admin";

          const personaToRoute: Record<string, string> = {
            'school_admin': 'school-admin',
            'school-admin': 'school-admin',
            'end_user': 'end-user',
            'end-user': 'end-user',
            'user': 'end-user',
            'teacher': 'end-user',
            'student': 'end-user',
            'parent': 'end-user',
            'owner': 'school-admin',
            'admin': 'school-admin',
            'platform_admin': 'school-admin',
          };

          const routePersona = personaToRoute[persona] || persona.replace(/_/g, "-");
          prodConsole.log(`[SetupRequired] Persona: ${persona}, Route: /onboarding/${routePersona}`);

          setTimeout(() => {
            navigate(`/onboarding/${routePersona}`, { replace: true });
          }, 1000);
        } else {
          // No onboarding state, no tenant — signup likely failed partway through
          prodConsole.log("[SetupRequired] No tenant, no onboarding state — offering setup recovery");
          setDiagnosis("no_tenant");
        }
      } catch (error) {
        prodConsole.error("Error checking onboarding state:", error);
        setDiagnosis("no_tenant");
      }
    }

    checkOnboardingState();
  }, [user, profile, roles, navigate]);

  const handleLogout = async () => {
    await signOut();
    navigate("/auth");
  };

  const handleCompleteSetup = () => {
    // Navigate to school-admin signup with email pre-filled via query param
    const email = user?.email || "";
    navigate(`/school-admin/signup?email=${encodeURIComponent(email)}`, { replace: true });
  };

  const handleContactSupport = () => {
    window.location.href = "mailto:support@brightpath.school?subject=Account Setup Required";
  };

  // Show loading state while checking (with 5s timeout)
  if (diagnosis === "checking" || diagnosis === "has_onboarding_state") {
    // If timed out during "checking", fall through to no_tenant recovery
    if (checkTimedOut && diagnosis === "checking") {
      // Timed out — show helpful message instead of spinning forever
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 2, bgcolor: 'background.default' }}>
          <Box sx={{ maxWidth: '28rem', width: '100%', bgcolor: 'white', borderRadius: '8px', boxShadow: 4, p: 4 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <Box sx={{ height: '64px', width: '64px', bgcolor: '#fff3e0', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
                <ErrorIcon sx={{ height: 32, width: 32, color: 'warning.dark' }} />
              </Box>
              <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.primary', mb: 1.5 }}>
                Taking Longer Than Expected
              </Box>
              <Box component="p" sx={{ color: 'text.secondary', mb: 3 }}>
                We could not verify your account status. This may be a temporary connection issue.
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, width: '100%' }}>
                <Button
                  onClick={() => window.location.reload()}
                  sx={{ width: '100%' }}
                  size="lg"
                >
                  <RefreshIcon sx={{ mr: 1, height: 20, width: 20 }} />
                  Try Again
                </Button>
                <Button
                  onClick={handleCompleteSetup}
                  variant="outline"
                  sx={{ width: '100%' }}
                  size="lg"
                >
                  <SchoolIcon sx={{ mr: 1, height: 20, width: 20 }} />
                  Complete School Setup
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
            </Box>
          </Box>
        </Box>
      );
    }

    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 2 }}>
        <Box sx={{ maxWidth: '28rem', width: '100%', bgcolor: 'white', borderRadius: '8px', boxShadow: 4, p: 4 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <Box sx={{ height: '64px', width: '64px', bgcolor: '#e3f2fd', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
              <RefreshIcon sx={{ height: 32, width: 32, color: 'primary.main', animation: 'spin 1s linear infinite' }} />
            </Box>
            <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.primary', mb: 1.5 }}>
              {diagnosis === "has_onboarding_state" ? "Resuming Onboarding..." : "Checking Account Status..."}
            </Box>
            <Box component="p" sx={{ color: 'text.secondary' }}>
              {diagnosis === "has_onboarding_state"
                ? "Redirecting you to continue your setup..."
                : "Please wait while we check your account setup..."}
            </Box>
          </Box>
        </Box>
      </Box>
    );
  }

  // Case: Has tenant but no roles — this is an admin/provisioning issue
  if (diagnosis === "has_tenant_no_roles") {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 2, bgcolor: 'background.default' }}>
        <Box sx={{ maxWidth: '28rem', width: '100%', bgcolor: 'white', borderRadius: '8px', boxShadow: 4, p: 4 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
            <Box sx={{ height: '64px', width: '64px', bgcolor: '#fff3e0', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
              <AdminPanelSettingsIcon sx={{ height: 32, width: 32, color: 'warning.dark' }} />
            </Box>
            <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.primary', mb: 1.5 }}>
              Role Assignment Pending
            </Box>
            <Box component="p" sx={{ color: 'text.secondary', mb: 1 }}>
              Your school account exists, but your role has not been assigned yet.
            </Box>
            <Box component="p" sx={{ color: 'text.secondary', mb: 4 }}>
              Please contact your school administrator to assign your role, or reach out to our support team for help.
            </Box>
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
                onClick={() => window.location.reload()}
                variant="outline"
                sx={{ width: '100%' }}
                size="lg"
              >
                <RefreshIcon sx={{ mr: 1, height: 20, width: 20 }} />
                Check Again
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
            <Box sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider', width: '100%' }}>
              <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                Support:{" "}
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

  // Case: No tenant at all — signup failed partway (e.g., DTO mismatch bug).
  // Offer to complete setup by redirecting to signup with email pre-filled.
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 2, bgcolor: 'background.default' }}>
      <Box sx={{ maxWidth: '28rem', width: '100%', bgcolor: 'white', borderRadius: '8px', boxShadow: 4, p: 4 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <Box sx={{ height: '64px', width: '64px', bgcolor: '#e3f2fd', borderRadius: '9999px', display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
            <SchoolIcon sx={{ height: 32, width: 32, color: 'primary.main' }} />
          </Box>

          <Box component="h1" sx={{ fontSize: '1.5rem', fontWeight: 700, color: 'text.primary', mb: 1.5 }}>
            Complete Your School Setup
          </Box>

          <Box component="p" sx={{ color: 'text.secondary', mb: 1 }}>
            Your account was created, but school setup did not finish.
          </Box>
          <Box component="p" sx={{ color: 'text.secondary', mb: 4 }}>
            This can happen due to a connection issue during sign-up. No worries — you can complete your setup now.
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, width: '100%' }}>
            <Button
              onClick={handleCompleteSetup}
              sx={{ width: '100%' }}
              size="lg"
            >
              <SchoolIcon sx={{ mr: 1, height: 20, width: 20 }} />
              Complete School Setup
            </Button>

            <Button
              onClick={handleContactSupport}
              variant="outline"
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

          <Box sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider', width: '100%' }}>
            <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Signed in as{" "}
              <Box component="strong">
                {user?.email || "unknown"}
              </Box>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
