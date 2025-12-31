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
import { supabase } from "@/integrations/supabase/client";
import { prodConsole } from "@/lib/production-logger";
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
        const { data, error } = await supabase
          .from("profiles")
          .select("must_change_password")
          .eq("id", user.id)
          .maybeSingle();

        if (error) {
          // Log error for debugging
          prodConsole.error("Error fetching password status:", error);
        } else if (data) {
          setMustChangePassword(data.must_change_password || false);
        }
      } catch (error) {
        // Log error for debugging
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
  // NOTE: Email confirmation is disabled for local development/testing.
  // In production, uncomment the following to require email verification:
  // if (!user.email_confirmed_at) {
  //   return <EmailVerificationGate />;
  // }
  // To enable in production:
  // 1. Set enable_confirmations = true in supabase/config.toml [auth.email] section
  // 2. Uncomment the check above
  // 3. Ensure email templates are configured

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

  // Single redirect point: check capabilities only after full auth flow
  const currentPath = location.pathname;
  const skipPaths = ["/onboarding", "/auth", "/profile"];
  const shouldSkipCheck = skipPaths.some((path) =>
    currentPath.startsWith(path)
  );

  if (!shouldSkipCheck) {
    const hasAccess = canAccessRoute(currentPath);
    if (!hasAccess) {
      const homeRoute = getHomeRoute();

      // Log unauthorized access attempt for security audit
      if (user?.id) {
        try {
          logUnauthorizedAccess(user.id, currentPath, "route_access");
        } catch (error) {
          // Silently handle logging errors
          prodConsole.error(
            "[ProtectedRoute] Failed to log unauthorized access:",
            error
          );
        }
      }

      // Prevent self-redirect loop
      if (currentPath === homeRoute) {
        prodConsole.warn(
          "[ProtectedRoute] Prevented self-redirect to:",
          homeRoute
        );
        return <Outlet />;
      }

      // Verify homeRoute is accessible
      if (homeRoute && !canAccessRoute(homeRoute)) {
        prodConsole.warn(
          "[ProtectedRoute] Home route not accessible, fallback to /"
        );
        try {
          return <Navigate to="/" replace />;
        } catch (error) {
          // Fallback if Navigate fails
          prodConsole.error("[ProtectedRoute] Navigation error:", error);
          return <Outlet />;
        }
      }

      try {
        return <Navigate to={homeRoute || "/"} replace />;
      } catch (error) {
        // Fallback if Navigate fails
        prodConsole.error("[ProtectedRoute] Navigation error:", error);
        return <Outlet />;
      }
    }
  }

  // Always render nested routes via Outlet
  return <Outlet />;
}
