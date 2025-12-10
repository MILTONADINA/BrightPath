import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useOnboardingStatus } from "@/hooks/useOnboardingStatus";
import { prodConsole } from "@/lib/production-logger";

interface OnboardingGuardProps {
  children: React.ReactNode;
}

const ONBOARDING_ROUTES = [
  "/onboarding",
  "/owner",
  "/platform",
  "/auth",
  "/about",
  "/privacy",
  "/terms",
  "/security-info",
  "/accept-invitation",
  "/school-admin/signup",
  "/reset-password",
  "/resume-signup",
];

export function OnboardingGuard({ children }: OnboardingGuardProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoading, shouldRedirect, redirectPath } = useOnboardingStatus();
  const [hasTimedOut, setHasTimedOut] = useState(false);

  useEffect(() => {
    const isSkipped = ONBOARDING_ROUTES.some((route) =>
      location.pathname.startsWith(route)
    );

    if (isSkipped) {
      return;
    }

    if (!isLoading && shouldRedirect && redirectPath) {
      prodConsole.info("[OnboardingGuard] Redirecting", {
        from: location.pathname,
        to: redirectPath,
        isLoading,
        shouldRedirect,
      });
      try {
        navigate(redirectPath, { replace: true });
      } catch (error) {
        // Silently handle navigation errors to prevent console errors
        import("@/lib/production-logger")
          .then(({ prodConsole }) => {
            prodConsole.error("[OnboardingGuard] Navigation error:", error);
          })
          .catch(() => {
            // Silently fail if logger unavailable
          });
      }
    }
  }, [isLoading, shouldRedirect, redirectPath, location.pathname, navigate]);

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;
    if (isLoading) {
      timeoutId = setTimeout(() => {
        prodConsole.warn(
          "OnboardingGuard: Loading timeout - rendering children anyway"
        );
        setHasTimedOut(true);
      }, 5000);
    }
    return () => clearTimeout(timeoutId);
  }, [isLoading]);

  const isSkipped = ONBOARDING_ROUTES.some((route) =>
    location.pathname.startsWith(route)
  );

  if (isLoading && !isSkipped && !hasTimedOut) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 sm:h-6 sm:w-6 animate-spin text-primary" />
      </div>
    );
  }

  if (shouldRedirect && !isSkipped) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 sm:h-6 sm:w-6 animate-spin text-primary" />
      </div>
    );
  }

  return <>{children}</>;
}
