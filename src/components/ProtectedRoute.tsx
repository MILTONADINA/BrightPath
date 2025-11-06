import { Navigate, useLocation, Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { Loader2 } from "lucide-react";
import { EmailVerificationGate } from "@/components/auth/EmailVerificationGate";
import { SetupWizard } from "@/components/auth/SetupWizard";
import { ChangePasswordPrompt } from "@/components/auth/ChangePasswordPrompt";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client.ts";


interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: string;
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { user, profile, isLoading, hasRole } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const location = useLocation();
  const [mustChangePassword, setMustChangePassword] = useState<boolean | null>(null);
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
          .from('profiles')
          .select('must_change_password')
          .eq('id', user.id)
          .single();

        if (!error && data) {
          setMustChangePassword(data.must_change_password || false);
        }
      } catch (error) {
        const { prodConsole } = await import("@/lib/production-logger");
        prodConsole.error('Error checking password status:', error);
      } finally {
        setCheckingPassword(false);
      }
    }

    checkPasswordStatus();
  }, [user, profile]);

  // Grace period to avoid flashing setup error while profile is being prepared
  useEffect(() => {
    if (!user) { setShowSetupError(false); return; }
    if (!profile?.tenant_id || !profile?.school_id) {
      const t = setTimeout(() => setShowSetupError(true), 3000);
      return () => clearTimeout(t);
    }
    setShowSetupError(false);
  }, [user, profile]);

  // Removed: useEffect redirect logic to prevent double-redirect loops
  // Now using single JSX-level <Navigate> below for cleaner flow

  if (isLoading || checkingPassword) {
    return (
      <div className="flex items-center justify-center min-h-screen" role="status" aria-label="Loading">
        <Loader2 className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 animate-spin text-primary" aria-hidden="true" />
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Check email verification
  if (!user.email_confirmed_at) {
    return <EmailVerificationGate />;
  }

  // Check if password change is required
  if (mustChangePassword) {
    return <ChangePasswordPrompt />;
  }

  // Check if profile setup is complete
  if (!profile?.tenant_id || !profile?.school_id) {
    // If we're on any onboarding route, always show the Setup Wizard
    if (location.pathname.startsWith('/onboarding')) {
      return <SetupWizard />;
    }

    // Admin/school_admin/principal roles can access SetupWizard
    const canSetupSchool = hasRole('admin') || hasRole('school_admin') || hasRole('principal');
    if (canSetupSchool) {
      return <SetupWizard />;
    }

    // During the grace period, avoid flashing an error and show a loader instead
    if (!showSetupError) {
      return (
        <div className="flex items-center justify-center min-h-screen" role="status" aria-label="Loading">
          <Loader2 className="h-12 w-12 sm:h-10 sm:w-10 md:h-8 md:w-8 animate-spin text-primary" aria-hidden="true" />
          <span className="sr-only">Loading...</span>
        </div>
      );
    }

    // Students, parents, and other staff should contact their admin
    return (
      <div className="flex items-center justify-center min-h-screen p-6 sm:p-5 md:p-4" role="alert">
        <Alert variant="destructive" className="max-w-md">
          <AlertDescription className="text-center space-y-5 sm:space-y-4">
            <h2 className="text-3xl sm:text-2xl md:text-xl font-bold">Account Setup Incomplete</h2>
            <p className="text-base sm:text-sm text-muted-foreground">
              Your account has not been properly set up by your institution's administrator.
              Please contact your school's IT department or administration to complete your account setup.
            </p>
            <p className="text-base sm:text-sm md:text-xs text-muted-foreground">
              Staff members should be added by administrators with proper school and role assignments.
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
  const skipPaths = ['/onboarding', '/auth', '/profile'];
  const shouldSkipCheck = skipPaths.some(path => currentPath.startsWith(path));

  if (!shouldSkipCheck && !canAccessRoute(currentPath)) {
    const homeRoute = getHomeRoute();

    // Prevent self-redirect loop
    if (currentPath === homeRoute) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn('[ProtectedRoute] Prevented self-redirect to:', homeRoute);
      }).catch(() => {});
      return <Outlet />;
    }

    // Verify homeRoute is accessible
    if (homeRoute && !canAccessRoute(homeRoute)) {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn('[ProtectedRoute] Home route not accessible, fallback to /');
      }).catch(() => {});
      return <Navigate to="/" replace />;
    }

    return <Navigate to={homeRoute || '/'} replace />;
  }

  // Always render nested routes via Outlet
  return <Outlet />;
}
