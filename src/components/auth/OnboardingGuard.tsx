import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useOnboardingStatus } from "@/hooks/useOnboardingStatus";

interface OnboardingGuardProps {
  children: React.ReactNode;
}

const ONBOARDING_ROUTES = ["/onboarding/school-admin", "/onboarding/user"];
const PUBLIC_ROUTES = [
  "/", "/auth", "/about", "/privacy", "/terms", "/security-info",
  "/accept-invitation", "/school-admin/signup", "/reset-password",
  "/onboarding/welcome", "/onboarding/standalone/school", 
  "/onboarding/group/organization", "/onboarding/group/schools"
];

export function OnboardingGuard({ children }: OnboardingGuardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoading, shouldRedirect, redirectPath } = useOnboardingStatus();

  useEffect(() => {
    // Don't redirect if on public routes or already on onboarding page
    if (
      PUBLIC_ROUTES.includes(location.pathname) ||
      ONBOARDING_ROUTES.includes(location.pathname)
    ) {
      return;
    }

    // If user has incomplete onboarding, redirect them
    if (shouldRedirect && redirectPath) {
      navigate(redirectPath, { replace: true });
    }
  }, [isLoading, shouldRedirect, redirectPath, navigate, location.pathname]);

  // Show loading while checking status (but not on public routes)
  if (isLoading && !PUBLIC_ROUTES.includes(location.pathname)) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 sm:h-6 sm:w-6 animate-spin text-primary" />
      </div>
    );
  }

  // If they should be redirected but we're waiting for navigation, show loading
  if (
    shouldRedirect &&
    !ONBOARDING_ROUTES.includes(location.pathname) &&
    !PUBLIC_ROUTES.includes(location.pathname)
  ) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 sm:h-6 sm:w-6 animate-spin text-primary" />
      </div>
    );
  }

  return <>{children}</>;
}
