
import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";

interface OnboardingGuardProps {
  children: React.ReactNode;
}

interface ProfileWithOnboarding {
  id: string;
  tenant_id?: string | null;
  school_id?: string | null;
  onboarding_complete?: boolean;
}

export function OnboardingGuard({ children }: OnboardingGuardProps) {
  const { profile, user, isLoading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  // FIX: Use ref to prevent effect from re-running after access is granted (loop prevention)
  // We rely on the parent component to remount us (key={user.id}) when user changes
  const hasChecked = useRef(false);

  useEffect(() => {
    // FIX: Only run once per component mount to prevent loops
    if (hasChecked.current) return;

    if (isLoading) return;

    // Mark as checked BEFORE any navigation to prevent loops
    hasChecked.current = true;

    // Unauthenticated users have no business inside ProtectedPageLayout —
    // redirect them to /auth. Without this, OnboardingGuard silently
    // returned and rendered the wrapped page content, leaving every
    // route under ProtectedPageLayout (incl. /onboarding/welcome)
    // effectively public. Caught by e2e onboarding spec on 2026-04-27.
    if (!user) {
      void navigate("/auth", { replace: true, state: { from: location.pathname } }); // void: router navigation does not reject unhandled
      return;
    }

    // Cast profile to include onboarding_complete field
    const profileData = profile as ProfileWithOnboarding | null;

    // Paths allowed for users without a tenant_id (during setup)
    const allowedPaths = [
      "/onboarding/school-admin",
      "/onboarding/welcome",
      "/onboarding/standalone/school",
      "/onboarding/group/organization",
      "/onboarding/group/schools",
      "/setup",
      "/setup-required",
      "/school-admin/signup",
    ];

    const isAllowedPath = allowedPaths.some(path => location.pathname.startsWith(path));

    // Users with tenant_id are set up — let them through to dashboard.
    // The SetupChecklist on the dashboard guides remaining configuration.
    // The 12-step wizard is available at /onboarding/school-admin for those who want it.
    if (profileData?.tenant_id) {
      return;
    }

    // Users with no tenant_id need to complete setup
    if (!isAllowedPath) {
      void navigate("/setup-required", { replace: true }); // void: router navigation does not reject unhandled
      return;
    }

  }, [profile, user, isLoading, location.pathname, navigate]);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  return <>{children}</>;
}
