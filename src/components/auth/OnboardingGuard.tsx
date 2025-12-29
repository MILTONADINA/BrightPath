
import { useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useLocation, useNavigate } from "react-router-dom";
import { LoadingSpinner } from "../shared/LoadingSpinner";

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

    // PERF: Track when effect runs
    const start = performance.now();
    console.error(`[OnboardingGuard] Effect run. IsLoading: ${isLoading}, User: ${!!user}, Profile: ${!!profile}`);

    if (isLoading || !user) return;

    // Mark as checked BEFORE any navigation to prevent loops
    hasChecked.current = true;

    // Cast profile to include onboarding_complete field
    const profileData = profile as ProfileWithOnboarding | null;

    console.error(`[OnboardingGuard] Profile loaded in ${performance.now() - start}ms. Tenant: ${profileData?.tenant_id}, Complete: ${profileData?.onboarding_complete}`);

    // List of paths that are allowed during setup/onboarding
    const allowedPaths = [
      "/onboarding/school-admin",
      "/onboarding/welcome",
      "/onboarding/standalone/school",
      "/onboarding/group/organization",
      "/onboarding/group/schools",
      "/setup",
      "/auth",
    ];

    const isAllowedPath = allowedPaths.some(path => location.pathname.startsWith(path));

    // BYPASS: If profile has onboarding_complete=true, user is fully set up
    // This is set by create-test-users.ts for E2E test users
    if (profileData?.onboarding_complete === true) {
      console.error(`[OnboardingGuard] Profile complete, allowing access. Time: ${performance.now() - start}ms`);
      // User has completed onboarding - allow access to all routes
      return;
    }

    // Case 1: Users with no tenant_id need to complete setup
    // They must go to /setup to create a school/tenant
    if (!profileData?.tenant_id && !isAllowedPath) {
      console.error(`[OnboardingGuard] Redirecting to /setup. Time: ${performance.now() - start}ms`);
      navigate("/setup", { replace: true });
      return;
    }

    // Case 2: Users with tenant_id but no onboarding_complete
    // may still be in progress - allow them to continue if on allowed path
    console.error(`[OnboardingGuard] Allowing access to ${location.pathname}. Time: ${performance.now() - start}ms`);

  }, [profile, user, isLoading, location.pathname, navigate]);

  if (isLoading) {
    return <LoadingSpinner />;
  }

  return <>{children}</>;
}
