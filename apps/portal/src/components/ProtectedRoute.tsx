import { Navigate, useLocation, Outlet } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import Box from "@mui/material/Box";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { useOnboardingStatus } from "@/hooks/useOnboardingStatus";
import { EmailVerificationGate } from "@/components/auth/EmailVerificationGate";
import { SetupWizard } from "@/components/auth/SetupWizard";
import { ChangePasswordPrompt } from "@/components/auth/ChangePasswordPrompt";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";
import { prodConsole } from "@/lib/production-logger";
import { fetchPasswordChangeStatus } from "@/lib/api/profile";
import { logUnauthorizedAccess } from "@/lib/auth/securityAuditLogger";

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
  } = useOnboardingStatus();
  const location = useLocation();
  const [mustChangePassword, setMustChangePassword] = useState<boolean | null>(
    null
  );
  const [checkingPassword, setCheckingPassword] = useState(true);
  const [showSetupError, setShowSetupError] = useState(false);

  // Check if user must change password
  useEffect(() => {
    async function checkPasswordStatus() {
      if (!user || !profile) {
        setCheckingPassword(false);
        return;
      }

      try {
        const result = await fetchPasswordChangeStatus();
        setMustChangePassword(result.must_change_password);
      } catch (error) {
        prodConsole.error("Error checking password status:", error);
      } finally {
        setCheckingPassword(false);
      }
    }

    checkPasswordStatus();
  }, [user, profile]);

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

  if (isLoading || checkingPassword || onboardingLoading) {
    return (
      <Box
        sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}
        role="status"
        aria-label="Loading"
      >
        <CircularProgress
          sx={{ height: { md: 32 }, width: { md: 32 }, animation: 'spin 1s linear infinite', color: 'primary.main' ,  height: '48px', width: '48px' }}
          aria-hidden="true"
        />
        <span className="sr-only">Loading...</span>
      </Box>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Email verification check
  // In production, require email verification before granting access.
  // For local dev with Supabase local, email confirmation may be disabled in config.toml.
  const isProduction = import.meta.env.VITE_ENV === 'production';
  if (isProduction && user.email && !user.email_confirmed_at) {
    return <EmailVerificationGate />;
  }

  // Check if password change is required
  if (mustChangePassword) {
    return <ChangePasswordPrompt />;
  }

  // Onboarding redirect: only force users into onboarding if they do NOT have
  // a tenant_id yet. Users who signed up via the single-screen flow already
  // have a tenant created, so they can go straight to the dashboard.
  // The guided onboarding wizard remains accessible at /onboarding/school-admin
  // for users who want it (linked from the SetupChecklist).
  if (shouldRedirectOnboarding && onboardingRedirectPath && !profile?.tenant_id) {
    // Don't redirect if already on the onboarding path
    if (!location.pathname.startsWith(onboardingRedirectPath)) {
      prodConsole.info("[ProtectedRoute] Redirecting to incomplete onboarding (no tenant_id):", {
        redirectPath: onboardingRedirectPath,
        currentPath: location.pathname
      });
      return <Navigate to={onboardingRedirectPath} replace />;
    }
  }

  // Check if profile setup is complete
  // For Group Owners, school_id can be null (they manage the group, not a single school)
  // So we only require tenant_id to be set. If onboarding was marked complete, allow access.
  if (!profile?.tenant_id) {
    // No tenant_id means incomplete setup
    // If we're on any onboarding route, always show the Setup Wizard
    if (location.pathname.startsWith("/onboarding")) {
      return <SetupWizard />;
    }

    // Check if user has incomplete onboarding - redirect them to resume
    if (shouldRedirectOnboarding && onboardingRedirectPath) {
      return <Navigate to={onboardingRedirectPath} replace />;
    }

    // For non-onboarding routes, validate onboarding completion
    // This ensures users complete required steps before accessing main app
    if (profile?.tenant_id) {
      // Validate onboarding asynchronously (don't block, but show warning if needed)
      import("@/lib/onboarding/onboardingValidation")
        .then(({ validateOnboardingCompletion }) => {
          validateOnboardingCompletion(user.id, profile.tenant_id)
            .then((validation) => {
              if (
                !validation.canProceed &&
                validation.missingRequiredSteps.length > 0
              ) {
                // Redirect to onboarding if required steps missing
                prodConsole.warn(
                  "Required onboarding steps missing:",
                  validation.missingRequiredSteps
                );
                // Note: This is handled by the onboarding redirect logic above
              }
            })
            .catch(() => {
              // Silent fail - don't block user
            });
        })
        .catch(() => {
          // Silent fail if validation module not available
        });
    }

    // Admin/school_admin/principal roles can access SetupWizard or resume onboarding
    const canSetupSchool =
      hasRole("admin") || hasRole("school_admin") || hasRole("principal");
    if (canSetupSchool) {
      // During the grace period, avoid flashing an error and show a loader instead
      if (!showSetupError) {
        return (
          <Box
            sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}
            role="status"
            aria-label="Loading"
          >
            <CircularProgress
              sx={{ height: { md: 32 }, width: { md: 32 }, animation: 'spin 1s linear infinite', color: 'primary.main' ,  height: '48px', width: '48px' }}
              aria-hidden="true"
            />
            <span className="sr-only">Loading...</span>
          </Box>
        );
      }

      // For users who can set up (school admins), offer to resume/continue setup
      return (
        <Box
          sx={{ p: { md: 2 } ,  display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 3 }}
          role="alert"
        >
          <Alert sx={{ maxWidth: 'md' }}>
            <AlertDescription sx={{ textAlign: 'center', display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
              <Box component="h2" sx={{ fontSize: { md: '1.25rem' } ,  fontSize: '1.875rem', fontWeight: 700 }}>
                Complete Your Setup
              </Box>
              <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' ,  fontSize: '1rem' }}>
                Your account setup is incomplete. You can continue where you
                left off.
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Button
                  onClick={() =>
                    (window.location.href = "/onboarding/school-admin")
                  }
                  sx={{ width: '100%' }}
                >
                  Continue Setup
                </Button>
                <Button
                  variant="outline"
                  onClick={() => (window.location.href = "/resume-signup")}
                  sx={{ width: '100%' }}
                >
                  Resume Signup
                </Button>
              </Box>
            </AlertDescription>
          </Alert>
        </Box>
      );
    }

    // During the grace period, avoid flashing an error and show a loader instead
    if (!showSetupError) {
      return (
        <Box
          sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}
          role="status"
          aria-label="Loading"
        >
          <CircularProgress
            sx={{ height: { md: 32 }, width: { md: 32 }, animation: 'spin 1s linear infinite', color: 'primary.main' ,  height: '48px', width: '48px' }}
            aria-hidden="true"
          />
          <span className="sr-only">Loading...</span>
        </Box>
      );
    }

    // Students, parents, and other staff should contact their admin
    return (
      <Box
        sx={{ p: { md: 2 } ,  display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', p: 3 }}
        role="alert"
      >
        <Alert variant="destructive" sx={{ maxWidth: 'md' }}>
          <AlertDescription sx={{ textAlign: 'center', display: { sm: 'flex' }, flexDirection: { sm: 'column' }, gap: { sm: 2 } }}>
            <Box component="h2" sx={{ fontSize: { md: '1.25rem' } ,  fontSize: '1.875rem', fontWeight: 700 }}>
              Account Setup Incomplete
            </Box>
            <Box component="p" sx={{ fontSize: { sm: '0.875rem' }, color: 'text.secondary' ,  fontSize: '1rem' }}>
              Your account has not been properly set up by your institution's
              administrator. Please contact your school's IT department or
              administration to complete your account setup.
            </Box>
            <Box component="p" sx={{ fontSize: { md: '0.75rem' }, color: 'text.secondary' ,  fontSize: '1rem' }}>
              Staff members should be added by administrators with proper school
              and role assignments.
            </Box>
          </AlertDescription>
        </Alert>
      </Box>
    );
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

  // Capability check: verify user can access the current route.
  // Some paths are universally accessible to any authenticated user:
  // - /onboarding/* — user is completing setup
  // - /profile — every user can view/edit their profile
  // - /help, /terms, /privacy — informational pages
  // - /setup-required — setup instructions
  // - /dashboard — generic landing (role-specific content handled inside)
  const currentPath = location.pathname;
  const universalPaths = ["/onboarding", "/profile", "/help", "/terms", "/privacy", "/setup-required", "/dashboard"];
  const isUniversalPath = universalPaths.some((path) =>
    currentPath === path || currentPath.startsWith(path + "/")
  );

  if (!isUniversalPath) {
    const hasAccess = canAccessRoute(currentPath);
    if (!hasAccess) {
      // Log unauthorized access attempt for security audit
      if (user?.id) {
        try {
          logUnauthorizedAccess(user.id, currentPath, "route_access");
        } catch (error) {
          prodConsole.error(
            "[ProtectedRoute] Failed to log unauthorized access:",
            error
          );
        }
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
