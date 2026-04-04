import { useNavigate } from "react-router-dom";
import ErrorIcon from "@mui/icons-material/Error";
import MailIcon from "@mui/icons-material/Mail";
import RefreshIcon from "@mui/icons-material/Refresh";
import SchoolIcon from "@mui/icons-material/School";
import AdminPanelSettingsIcon from "@mui/icons-material/AdminPanelSettings";
import { useAuth } from "@/contexts/AuthContext";
import { fetchIncompleteOnboardingState } from "@/lib/api/settings";
import { useEffect, useState, useRef } from "react";
import { prodConsole } from "@/lib/production-logger";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Divider from "@mui/material/Divider";
import Link from "@mui/material/Link";

/**
 * Account diagnosis result determines which UI to show.
 *
 * - "has_tenant_and_roles" -> redirect to dashboard (shouldn't stay here)
 * - "has_tenant_no_roles"  -> admin issue: tenant exists but roles missing
 * - "no_tenant"            -> signup failed halfway: offer to complete setup
 * - "has_onboarding_state" -> incomplete onboarding: redirect to resume
 * - "checking"             -> still loading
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

      if (hasRedirected.current) return;

      prodConsole.log(`[SetupRequired] Checking state for user ${user.id}`);

      const hasTenantId = profile
        ? "tenant_id" in profile && !!profile.tenant_id
        : false;
      const hasUserRoles = roles && roles.length > 0;

      if (hasTenantId && hasUserRoles) {
        hasRedirected.current = true;
        prodConsole.log("[SetupRequired] Has tenant + roles, redirecting to dashboard");
        navigate("/admin/dashboard", { replace: true });
        return;
      }

      if (hasTenantId && !hasUserRoles) {
        prodConsole.log("[SetupRequired] Has tenant but no roles — admin issue");
        setDiagnosis("has_tenant_no_roles");
        return;
      }

      try {
        const onboardingState = await fetchIncompleteOnboardingState();
        prodConsole.log(`[SetupRequired] Found state: ${JSON.stringify(onboardingState)}`);

        if (onboardingState) {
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
    const email = user?.email || "";
    navigate(`/school-admin/signup?email=${encodeURIComponent(email)}`, { replace: true });
  };

  const handleContactSupport = () => {
    window.location.href = "mailto:support@brightpath.school?subject=Account Setup Required";
  };

  // Loading / redirecting state
  if (diagnosis === "checking" || diagnosis === "has_onboarding_state") {
    if (checkTimedOut && diagnosis === "checking") {
      return (
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", p: 2, bgcolor: "background.default" }}>
          <Paper elevation={3} sx={{ maxWidth: 440, width: "100%", p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
            <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
              <Box
                sx={{
                  width: 64, height: 64, borderRadius: "50%",
                  bgcolor: "warning.light", display: "flex",
                  alignItems: "center", justifyContent: "center", mb: 3,
                }}
              >
                <ErrorIcon sx={{ fontSize: 32, color: "warning.dark" }} />
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>
                Taking Longer Than Expected
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                We could not verify your account status. This may be a temporary connection issue.
              </Typography>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, width: "100%" }}>
                <Button
                  variant="contained"
                  fullWidth
                  onClick={() => window.location.reload()}
                  startIcon={<RefreshIcon />}
                  sx={{ height: 44, textTransform: "none", fontWeight: 600 }}
                >
                  Try Again
                </Button>
                <Button
                  variant="outlined"
                  fullWidth
                  onClick={handleCompleteSetup}
                  startIcon={<SchoolIcon />}
                  sx={{ height: 44, textTransform: "none" }}
                >
                  Complete School Setup
                </Button>
                <Button
                  variant="outlined"
                  fullWidth
                  onClick={handleLogout}
                  sx={{ height: 44, textTransform: "none" }}
                >
                  Sign Out
                </Button>
              </Box>
            </Box>
          </Paper>
        </Box>
      );
    }

    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", p: 2, bgcolor: "background.default" }}>
        <Paper elevation={3} sx={{ maxWidth: 440, width: "100%", p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
            <CircularProgress size={48} sx={{ color: "text.primary", mb: 3 }} />
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>
              {diagnosis === "has_onboarding_state" ? "Resuming Onboarding..." : "Checking Account Status..."}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {diagnosis === "has_onboarding_state"
                ? "Redirecting you to continue your setup..."
                : "Please wait while we check your account setup..."}
            </Typography>
          </Box>
        </Paper>
      </Box>
    );
  }

  // Has tenant but no roles
  if (diagnosis === "has_tenant_no_roles") {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", p: 2, bgcolor: "background.default" }}>
        <Paper elevation={3} sx={{ maxWidth: 440, width: "100%", p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
            <Box
              sx={{
                width: 64, height: 64, borderRadius: "50%",
                bgcolor: "warning.light", display: "flex",
                alignItems: "center", justifyContent: "center", mb: 3,
              }}
            >
              <AdminPanelSettingsIcon sx={{ fontSize: 32, color: "warning.dark" }} />
            </Box>
            <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>
              Role Assignment Pending
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Your school account exists, but your role has not been assigned yet.
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Please contact your school administrator to assign your role, or reach out to our support team for help.
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, width: "100%" }}>
              <Button
                variant="contained"
                fullWidth
                onClick={handleContactSupport}
                startIcon={<MailIcon />}
                sx={{ height: 44, textTransform: "none", fontWeight: 600 }}
              >
                Contact Support
              </Button>
              <Button
                variant="outlined"
                fullWidth
                onClick={() => window.location.reload()}
                startIcon={<RefreshIcon />}
                sx={{ height: 44, textTransform: "none" }}
              >
                Check Again
              </Button>
              <Button
                variant="outlined"
                fullWidth
                onClick={handleLogout}
                sx={{ height: 44, textTransform: "none" }}
              >
                Sign Out
              </Button>
            </Box>
            <Divider sx={{ width: "100%", my: 3 }} />
            <Typography variant="body2" color="text.secondary">
              Support:{" "}
              <Link href="mailto:support@brightpath.school" underline="hover">
                support@brightpath.school
              </Link>
            </Typography>
          </Box>
        </Paper>
      </Box>
    );
  }

  // No tenant — signup failed partway
  return (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "100vh", p: 2, bgcolor: "background.default" }}>
      <Paper elevation={3} sx={{ maxWidth: 440, width: "100%", p: { xs: 3, sm: 4 }, borderRadius: 3 }}>
        <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <Box
            sx={{
              width: 64, height: 64, borderRadius: "50%",
              bgcolor: "primary.light", display: "flex",
              alignItems: "center", justifyContent: "center", mb: 3,
            }}
          >
            <SchoolIcon sx={{ fontSize: 32, color: "text.primary" }} />
          </Box>

          <Typography variant="h5" sx={{ fontWeight: 700, mb: 1.5 }}>
            Complete Your School Setup
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Your account was created, but school setup did not finish.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            This can happen due to a connection issue during sign-up. No worries — you can complete your setup now.
          </Typography>

          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5, width: "100%" }}>
            <Button
              variant="contained"
              fullWidth
              onClick={handleCompleteSetup}
              startIcon={<SchoolIcon />}
              sx={{ height: 44, textTransform: "none", fontWeight: 600 }}
            >
              Complete School Setup
            </Button>
            <Button
              variant="outlined"
              fullWidth
              onClick={handleContactSupport}
              startIcon={<MailIcon />}
              sx={{ height: 44, textTransform: "none" }}
            >
              Contact Support
            </Button>
            <Button
              variant="outlined"
              fullWidth
              onClick={handleLogout}
              sx={{ height: 44, textTransform: "none" }}
            >
              Sign Out
            </Button>
          </Box>

          <Divider sx={{ width: "100%", my: 3 }} />
          <Typography variant="body2" color="text.secondary">
            Signed in as{" "}
            <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
              {user?.email || "unknown"}
            </Typography>
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
}
