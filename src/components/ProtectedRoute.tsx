import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Loader2 } from "lucide-react";
import { EmailVerificationGate } from "@/components/auth/EmailVerificationGate";
import { SetupWizard } from "@/components/auth/SetupWizard";
import { ChangePasswordPrompt } from "@/components/auth/ChangePasswordPrompt";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRole?: string;
}

export function ProtectedRoute({ children, requiredRole }: ProtectedRouteProps) {
  const { user, profile, isLoading, hasRole } = useAuth();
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
        console.error('Error checking password status:', error);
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
      const t = setTimeout(() => setShowSetupError(true), 1500);
      return () => clearTimeout(t);
    }
    setShowSetupError(false);
  }, [user, profile]);

  if (isLoading || checkingPassword) {
    return (
      <div className="flex items-center justify-center min-h-screen" role="status" aria-label="Loading">
        <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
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
          <Loader2 className="h-8 w-8 animate-spin text-primary" aria-hidden="true" />
          <span className="sr-only">Loading...</span>
        </div>
      );
    }

    // Students, parents, and other staff should contact their admin
    return (
      <div className="flex items-center justify-center min-h-screen p-4" role="alert">
        <Alert variant="destructive" className="max-w-md" aria-live="assertive">
          <AlertDescription className="text-center space-y-4">
            <h2 className="text-2xl font-bold">Account Setup Pending</h2>
            <p className="text-muted-foreground">
              Your institution hasn’t completed your account setup yet. This can take a few minutes after first sign-in.
            </p>
            <p className="text-sm text-muted-foreground">
              If this continues, contact your school’s IT or administrator to finalize your school and role assignment.
            </p>
            <div className="flex items-center justify-center gap-4 pt-2">
              <button onClick={() => window.location.reload()} className="text-primary hover:underline">
                Try again
              </button>
              <a href="/onboarding" className="text-primary hover:underline">
                Open Setup Wizard
              </a>
            </div>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (requiredRole && !hasRole(requiredRole)) {
    return (
      <div className="flex items-center justify-center min-h-screen p-4" role="alert">
        <Alert variant="destructive" className="max-w-md">
          <AlertDescription className="text-center">
            <h2 className="text-2xl font-bold mb-2">Access Denied</h2>
            <p className="text-muted-foreground">
              You don't have permission to access this page. Required role: {requiredRole}
            </p>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return <>{children}</>;
}
