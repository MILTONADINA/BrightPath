import { useNavigate } from "react-router-dom";
import SchoolIcon from "@mui/icons-material/School";
import MailIcon from "@mui/icons-material/Mail";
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
import { TimedOutView, NoRolesView, GrantsWithoutScreenView } from "./SetupRequiredDiagnosisViews";
import { useCapabilityProjection } from "@/components/navigation/capability-projection/useCapabilityProjection";
import { grantHomeRoute, projectionHasGrantedOperations } from "@/components/navigation/capability-projection/grantRouting";
import { toast } from "sonner";


/**
 * Account diagnosis result determines which UI to show.
 *
 * - "has_tenant_and_roles" -> redirect to dashboard (shouldn't stay here)
 * - "has_tenant_no_roles"  -> admin issue: tenant exists but roles missing
 * - "no_tenant"            -> signup failed halfway: offer to complete setup
 * - "has_onboarding_state" -> incomplete onboarding: redirect to resume
 * - "has_tenant_grants_no_screen" -> no legacy role, live access grants
 *   (OWNER-GRANT-001 A) but no bound portal screen serves them: not "pending"
 * - "grants_unverified"    -> no legacy role and the capability projection
 *   could not be read: retryable, never diagnosed as "role pending"
 * - "checking"             -> still loading
 *
 * A tenant user with no legacy role whose projection binds a screen is sent
 * to that grant home route instead.
 */
type AccountDiagnosis =
  | "checking"
  | "has_tenant_and_roles"
  | "has_tenant_no_roles"
  | "has_tenant_grants_no_screen"
  | "grants_unverified"
  | "no_tenant"
  | "has_onboarding_state";

export default function SetupRequired() {
  const navigate = useNavigate();
  const { signOut, user, profile, roles } = useAuth();
  const [diagnosis, setDiagnosis] = useState<AccountDiagnosis>("checking");
  const [checkTimedOut, setCheckTimedOut] = useState(false);
  const hasRedirected = useRef(false);
  const projection = useCapabilityProjection(!roles || roles.length === 0);

  // If the user already has a tenant_id AND roles, they don't belong on this page.
  useEffect(() => {
    if (!profile || hasRedirected.current) return;
    const hasTenantId = "tenant_id" in profile && !!profile.tenant_id;
    const hasRoles = roles && roles.length > 0;
    if (hasTenantId && hasRoles) {
      hasRedirected.current = true;
      prodConsole.log("[SetupRequired] User has tenant_id and roles, redirecting to admin dashboard");
      void navigate("/admin/dashboard", { replace: true }); // void: router navigation does not reject unhandled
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
        void navigate("/admin/dashboard", { replace: true }); // void: router navigation does not reject unhandled
        return;
      }

      if (hasTenantId && !hasUserRoles) {
        // OWNER-GRANT-001 A: authority may be a live access grant, not a role.
        if (projection.status === "loading") return;
        const grantHome = grantHomeRoute(projection);
        if (grantHome) {
          hasRedirected.current = true;
          void navigate(grantHome, { replace: true }); // void: router navigation does not reject unhandled
          return;
        }
        if (projection.status === "unavailable") {
          setDiagnosis("grants_unverified");
          return;
        }
        if (projectionHasGrantedOperations(projection)) {
          setDiagnosis("has_tenant_grants_no_screen");
          return;
        }
        prodConsole.log("[SetupRequired] Has tenant but no roles — admin issue");
        setDiagnosis("has_tenant_no_roles");
        return;
      }

      try {
        const onboardingState = await fetchIncompleteOnboardingState();
        prodConsole.log(`[SetupRequired] Found state: ${JSON.stringify(onboardingState)}`);

        if (onboardingState) {
          // Incomplete onboarding found — redirect to signup to complete setup
          setDiagnosis("has_onboarding_state");
          const email = user?.email || "";
          prodConsole.log(`[SetupRequired] Incomplete onboarding, redirecting to signup`);
          void navigate(`/school-admin/signup?email=${encodeURIComponent(email)}`, { replace: true }); // void: router navigation does not reject unhandled
        } else {
          prodConsole.log("[SetupRequired] No tenant, no onboarding state — offering setup recovery");
          setDiagnosis("no_tenant");
        }
      } catch (error) {
        prodConsole.error("Error checking onboarding state:", error);
        setDiagnosis("no_tenant");
      }
    }

    void checkOnboardingState(); // void: checkOnboardingState catches and logs its own errors
  }, [user, profile, roles, navigate, projection]);

  const handleLogout = async () => {
    try {
      await signOut();
      void navigate("/auth"); // void: router navigation does not reject unhandled
    } catch (error: unknown) {
      prodConsole.error("[SetupRequired] Sign out failed:", error);
      toast.error("Failed to sign out. Please try again.");
    }
  };

  const handleCompleteSetup = () => {
    const email = user?.email || "";
    void navigate(`/school-admin/signup?email=${encodeURIComponent(email)}`, { replace: true }); // void: router navigation does not reject unhandled
  };

  const handleContactSupport = () => {
    window.location.href = "mailto:miltonadina@gmail.com?subject=Account Setup Required";
  };

  // Loading / redirecting state
  if (diagnosis === "checking" || diagnosis === "has_onboarding_state") {
    if (checkTimedOut && diagnosis === "checking") {
      return (
        <TimedOutView
          onCompleteSetup={handleCompleteSetup}
          onContactSupport={handleContactSupport}
          onLogout={() => { void handleLogout(); }}
        />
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

  if (diagnosis === "grants_unverified") {
    return (
      <TimedOutView
        onCompleteSetup={handleCompleteSetup}
        onContactSupport={handleContactSupport}
        onLogout={() => { void handleLogout(); }}
      />
    );
  }

  if (diagnosis === "has_tenant_grants_no_screen") {
    return (
      <GrantsWithoutScreenView
        onCompleteSetup={handleCompleteSetup}
        onContactSupport={handleContactSupport}
        onLogout={() => { void handleLogout(); }}
      />
    );
  }

  // Has tenant but no roles
  if (diagnosis === "has_tenant_no_roles") {
    return (
      <NoRolesView
        onCompleteSetup={handleCompleteSetup}
        onContactSupport={handleContactSupport}
        onLogout={() => { void handleLogout(); }}
      />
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
              onClick={() => { void handleLogout(); }}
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
