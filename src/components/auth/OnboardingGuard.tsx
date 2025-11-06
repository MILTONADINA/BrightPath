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

// Routes that should not trigger onboarding redirects
const SKIP_ONBOARDING_CHECK = [
  ...PUBLIC_ROUTES,
  ...ONBOARDING_ROUTES,
  "/owner", "/owner/console", "/platform"
];

export function OnboardingGuard({ children }: OnboardingGuardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoading, shouldRedirect, redirectPath } = useOnboardingStatus();

  useEffect(() => {
    // Don't redirect if on routes that should skip onboarding check
    if (SKIP_ONBOARDING_CHECK.some(route => location.pathname.startsWith(route))) {
      return;
    }

    // If user has incomplete onboarding, redirect them (only once)
    if (!isLoading && shouldRedirect && redirectPath) {
      navigate(redirectPath, { replace: true });
    }
  }, [isLoading, shouldRedirect, redirectPath, location.pathname, navigate]);

  // Show loading while checking status (but not on routes that skip checks)
  if (isLoading && !SKIP_ONBOARDING_CHECK.some(route => location.pathname.startsWith(route))) {
    // Add timeout fallback to prevent infinite loading
    setTimeout(() => {
      import("@/lib/production-logger").then(({ prodConsole }) => {
        prodConsole.warn("OnboardingGuard: Loading timeout - rendering children anyway");
      }).catch(() => {});
    }, 5000);

    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 sm:h-6 sm:w-6 animate-spin text-primary" />
      </div>
    );
  }

  // If they should be redirected but we're waiting for navigation, show loading
  if (
    !isLoading &&
    shouldRedirect &&
    !SKIP_ONBOARDING_CHECK.some(route => location.pathname.startsWith(route))
  ) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 sm:h-6 sm:w-6 animate-spin text-primary" />
      </div>
    );
  }

  return <>{children}</>;
}
