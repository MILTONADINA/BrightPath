import { Navigate, useLocation, Outlet } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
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
}

export function ProtectedRoute({ requiredRole }: ProtectedRouteProps) {
  const { user, profile, isLoading, hasRole } = useAuth();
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
      <div
        className="flex items-center justify-center min-h-screen"
        role="status"
        aria-label="Loading"
      >
        <CircularProgress
          className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 animate-spin text-primary"
          aria-hidden="true"
        />
        <span className="sr-only">Loading...</span>
      </div>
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

  // CRITICAL FIX: Check for incomplete onboarding FIRST
  // User may have tenant_id from completing step 0 (org basics)
  // but still need to complete remaining onboarding steps
  if (shouldRedirectOnboarding && onboardingRedirectPath) {
    // Don't redirect if already on the onboarding path
    if (!location.pathname.startsWith(onboardingRedirectPath)) {
      prodConsole.info("[ProtectedRoute] Redirecting to incomplete onboarding:", {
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
          <div
            className="flex items-center justify-center min-h-screen"
            role="status"
            aria-label="Loading"
          >
            <CircularProgress
              className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 animate-spin text-primary"
              aria-hidden="true"
            />
            <span className="sr-only">Loading...</span>
          </div>
        );
      }

      // For users who can set up (school admins), offer to resume/continue setup
      return (
        <div
          className="flex items-center justify-center min-h-screen p-6 sm:p-5 md:p-4"
          role="alert"
        >
          <Alert className="max-w-md">
            <AlertDescription className="text-center space-y-5 sm:space-y-4">
              <h2 className="text-3xl sm:text-2xl md:text-xl font-bold">
                Complete Your Setup
              </h2>
              <p className="text-base sm:text-sm text-muted-foreground">
                Your account setup is incomplete. You can continue where you
                left off.
              </p>
              <div className="flex flex-col gap-3">
                <Button
                  onClick={() =>
                    (window.location.href = "/onboarding/school-admin")
                  }
                  className="w-full"
                >
                  Continue Setup
                </Button>
                <Button
                  variant="outline"
                  onClick={() => (window.location.href = "/resume-signup")}
                  className="w-full"
                >
                  Resume Signup
                </Button>
              </div>
            </AlertDescription>
          </Alert>
        </div>
      );
    }

    // During the grace period, avoid flashing an error and show a loader instead
    if (!showSetupError) {
      return (
        <div
          className="flex items-center justify-center min-h-screen"
          role="status"
          aria-label="Loading"
        >
          <CircularProgress
            className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 animate-spin text-primary"
            aria-hidden="true"
          />
          <span className="sr-only">Loading...</span>
        </div>
      );
    }

    // Students, parents, and other staff should contact their admin
    return (
      <div
        className="flex items-center justify-center min-h-screen p-6 sm:p-5 md:p-4"
        role="alert"
      >
        <Alert variant="destructive" className="max-w-md">
          <AlertDescription className="text-center space-y-5 sm:space-y-4">
            <h2 className="text-3xl sm:text-2xl md:text-xl font-bold">
              Account Setup Incomplete
            </h2>
            <p className="text-base sm:text-sm text-muted-foreground">
              Your account has not been properly set up by your institution's
              administrator. Please contact your school's IT department or
              administration to complete your account setup.
            </p>
            <p className="text-base sm:text-sm md:text-xs text-muted-foreground">
              Staff members should be added by administrators with proper school
              and role assignments.
            </p>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (requiredRole && !hasRole(requiredRole)) {
    // Soft redirect with friendly message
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
