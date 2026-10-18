import { Navigate, useLocation, Outlet } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import { visuallyHidden } from "@mui/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { UNIVERSAL_AUTHENTICATED_ROUTES } from "@/hooks/useCapabilities/capability-route-policy";
import { useRouteRelease } from "@/hooks/useReleaseAdmission";
import { useOnboardingStatus } from "@/hooks/useOnboardingStatus";
import { EmailVerificationGate } from "@/components/auth/EmailVerificationGate";
import { SetupWizard } from "@/components/auth/SetupWizard";
import { ChangePasswordPrompt } from "@/components/auth/ChangePasswordPrompt";
import { lazy, Suspense, useEffect, useState } from "react";
import { prodConsole } from "@/lib/production-logger";
import { fetchPasswordChangeStatus } from "@/lib/api/profile";
import { logUnauthorizedAccess } from "@/lib/auth/securityAuditLogger";
import { ErrorState } from "@/components/shared/ErrorState";
import { subscribeToForcedPasswordChange } from "@/lib/auth/password-change-response-guard";

// INV-AUTHZ-034: loaded only when a release guard has something to render.
const ReleaseRouteState = lazy(() => import("@/components/release/ReleaseRouteState"));

interface ProtectedRouteProps {
  requiredRole?: string;
  allowedRoles?: string[];
}

export function ProtectedRoute({ requiredRole, allowedRoles }: ProtectedRouteProps) {
  const { user, profile, isLoading, hasRole, hasAnyRole } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const {
    isLoading: onboardingLoading,
    shouldRedirect: shouldRedirectOnboarding,
    redirectPath: onboardingRedirectPath,
    error: onboardingError,
    refetch: refetchOnboarding,
  } = useOnboardingStatus();
  const location = useLocation();
  // INV-AUTHZ-034: `inactive` (no hooks, no request) unless this build enables
  // profile-driven navigation.
  const release = useRouteRelease(location.pathname);
  const [mustChangePassword, setMustChangePassword] = useState<boolean | null>(
    null
  );
  const [checkingPassword, setCheckingPassword] = useState(true);
  const [passwordStatusError, setPasswordStatusError] = useState<unknown>(null);
  const [passwordStatusRetry, setPasswordStatusRetry] = useState(0);
  const [forcedByResponse, setForcedByResponse] = useState(false);
  const [_showSetupError, setShowSetupError] = useState(false);

  // Check if user must change password
  useEffect(() => {
    let active = true;

    async function checkPasswordStatus() {
      if (!user || !profile) {
        if (active) setCheckingPassword(false);
        return;
      }

      try {
        setPasswordStatusError(null);
        setCheckingPassword(true);
        const result = await fetchPasswordChangeStatus();
        if (active) setMustChangePassword(result.must_change_password);
      } catch (error) {
        prodConsole.error("Error checking password status:", error);
        if (active) setPasswordStatusError(error);
      } finally {
        if (active) setCheckingPassword(false);
      }
    }

    void checkPasswordStatus();
    return () => {
      active = false;
    };
  }, [user, profile, passwordStatusRetry]);

  useEffect(() => {
    setForcedByResponse(false);
  }, [user?.id]);

  useEffect(
    () =>
      subscribeToForcedPasswordChange(() => {
        setPasswordStatusError(null);
        setCheckingPassword(false);
        setForcedByResponse(true);
      }),
    [],
  );

  // Grace period to avoid flashing setup error while profile is being prepared
  useEffect(() => {
    if (!user) {
      setShowSetupError(false);
      return;
    }
    if (!profile?.tenant_id || !profile?.school_id) {
      const t = setTimeout(() => setShowSetupError(true), 1500);
      return () => clearTimeout(t);
    }
    setShowSetupError(false);
  }, [user, profile]);

  // Removed: useEffect redirect logic to prevent double-redirect loops
  // Now using single JSX-level <Navigate> below for cleaner flow

  if (isLoading || checkingPassword || onboardingLoading || release.kind === 'loading') {
    return (
      <Box
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}
        role="status"
        aria-label="Loading"
      >
        <CircularProgress
          sx={{ height: { xs: '48px', md: 32 }, width: { xs: '48px', md: 32 }, animation: 'spin 1s linear infinite', color: 'primary.main' }}
          aria-hidden="true"
        />
        <Box component="span" sx={visuallyHidden}>Loading...</Box>
      </Box>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // INV-TRUTH-001: profile/onboarding verification failures must win over
  // setup redirects; an outage cannot establish that an existing user is new.
  if (onboardingError) {
    return (
      <ErrorState
        error={onboardingError}
        title="Unable to verify account setup"
        message="Your account setup status could not be verified. Retry before continuing."
        retry={() => { refetchOnboarding(); }}
      />
    );
  }

  // Email verification check
  // In production, require email verification before granting access.
  // For local dev with Supabase local, email confirmation may be disabled in config.toml.
  const isProduction = import.meta.env.VITE_ENV === 'production';
  if (isProduction && user.email && !user.email_confirmed_at) {
    return <EmailVerificationGate />;
  }

  // Check if password change is required
  if (mustChangePassword || forcedByResponse) {
    return (
      <ChangePasswordPrompt
        onPasswordChanged={() => {
          setMustChangePassword(false);
          setForcedByResponse(false);
        }}
      />
    );
  }

  if (passwordStatusError) {
    return (
      <ErrorState
        error={passwordStatusError}
        title="Unable to verify password status"
        message="Retry before accessing your account."
        retry={() => {
          setPasswordStatusError(null);
          setCheckingPassword(true);
          setPasswordStatusRetry((attempt) => attempt + 1);
        }}
      />
    );
  }

  // Platform administrators are intentionally global identities. Their role
  // is stored with a null tenant, so school onboarding/recovery does not apply.
  const isGlobalPlatformAdmin =
    !profile?.tenant_id && hasRole("platform_admin");

  // Onboarding redirect: only force users into onboarding if they do NOT have
  // a tenant_id yet. Users who signed up via the single-screen flow already
  // have a tenant created, so they can go straight to the dashboard.
  // The guided onboarding wizard remains accessible at /onboarding/school-admin
  // for users who want it (linked from the SetupChecklist).
  if (shouldRedirectOnboarding && onboardingRedirectPath && !profile?.tenant_id && !isGlobalPlatformAdmin) {
    // Don't redirect if already on the onboarding path
    if (!location.pathname.startsWith(onboardingRedirectPath)) {
      prodConsole.info("[ProtectedRoute] Redirecting to incomplete onboarding (no tenant_id):", {
        redirectPath: onboardingRedirectPath,
        currentPath: location.pathname
      });
      return <Navigate to={onboardingRedirectPath} replace />;
    }
  }

  // Tenant check: users with tenant_id pass through to dashboard.
  // The SetupChecklist on the dashboard handles remaining configuration.
  // Users WITHOUT tenant_id are sent to /setup-required for recovery.
  if (!profile?.tenant_id && !isGlobalPlatformAdmin) {
    // Allow onboarding routes (user explicitly navigated there)
    if (location.pathname.startsWith("/onboarding")) {
      return <SetupWizard />;
    }

    // No tenant_id and not on onboarding route → send to setup-required
    return <Navigate to="/setup-required" replace />;
  }

  if (requiredRole && !hasRole(requiredRole)) {
    // Soft redirect with friendly message
    const homeRoute = getHomeRoute();
    return <Navigate to={homeRoute} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !hasAnyRole(allowedRoles)) {
    // User doesn't have any of the allowed roles
    const homeRoute = getHomeRoute();
    return <Navigate to={homeRoute} replace />;
  }

  // INV-AUTHZ-034: a route the active release does not admit is "not available
  // in this release" (or, when we could not find out, a retryable error). It is
  // rendered in the shell and is never a redirect: the role check below reads
  // the same predicate and would otherwise bounce the user to a home route the
  // release may not admit either.
  if (release.kind === 'denied' || release.kind === 'error') {
    return (
      <Suspense fallback={null}>
        <ReleaseRouteState release={release} />
      </Suspense>
    );
  }

  // Capability check: verify user can access the current route.
  // Some paths are universally accessible to any authenticated user:
  // - /onboarding/* — user is completing setup
  // - /profile — every user can view/edit their profile
  // - /help, /terms, /privacy — informational pages
  // - /setup-required — setup instructions
  // - /dashboard — generic landing (role-specific content handled inside)
  // - /subscription-required — billing state shown on a 402 subscription denial
  // - /security/mfa — mandatory MFA setup must remain reachable before MFA is enabled
  const currentPath = location.pathname;
  const universalPaths = ["/onboarding", "/profile", "/help", "/terms", "/privacy", "/setup-required", "/dashboard", "/security/mfa", "/subscription-required", ...UNIVERSAL_AUTHENTICATED_ROUTES];
  const isUniversalPath = universalPaths.some((path) =>
    currentPath === path || currentPath.startsWith(path + "/")
  );

  if (!isUniversalPath) {
    const hasAccess = canAccessRoute(currentPath);
    if (!hasAccess) {
      // Log unauthorized access attempt for security audit
      if (user?.id) {
        logUnauthorizedAccess(user.id, currentPath, "route_access").catch(
          (error: unknown) => {
            prodConsole.error(
              "[ProtectedRoute] Failed to log unauthorized access:",
              error
            );
          }
        );
      }

      const homeRoute = getHomeRoute();

      // Prevent infinite redirect loop: if home route equals current path
      // or home route is also inaccessible, go to root "/"
      if (currentPath === homeRoute) {
        prodConsole.warn(
          "[ProtectedRoute] Self-redirect detected, falling back to /"
        );
        return <Navigate to="/" replace />;
      }

      if (homeRoute && !canAccessRoute(homeRoute)) {
        prodConsole.warn(
          "[ProtectedRoute] Home route not accessible, falling back to /"
        );
        return <Navigate to="/" replace />;
      }

      return <Navigate to={homeRoute || "/"} replace />;
    }
  }

  return <Outlet />;
}
