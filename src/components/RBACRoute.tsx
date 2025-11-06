import { ReactNode, useEffect, useRef } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { LoadingSpinner } from "./shared/LoadingSpinner";
import { toast } from "sonner";

interface RBACRouteProps {
  children: ReactNode;
  path: string;
}

// Global flag to prevent multiple toasts during navigation
let lastToastTime = 0;
const TOAST_COOLDOWN = 2000; // 2 seconds between toasts

/**
 * Route wrapper with strict role-based access control
 * Soft redirects unauthorized access with toast (no 403 page)
 */
export function RBACRoute({ children, path }: RBACRouteProps) {
  const { user, isLoading } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const location = useLocation();
  const navigate = useNavigate();
  const hasCheckedPath = useRef<string>("");

  useEffect(() => {
    // Only check once per path after loading complete
    if (!isLoading && user && hasCheckedPath.current !== path) {
      hasCheckedPath.current = path;

      if (!canAccessRoute(path)) {
        const now = Date.now();
        const homeRoute = getHomeRoute();

        // Only show toast if cooldown period has passed
        if (now - lastToastTime > TOAST_COOLDOWN) {
          lastToastTime = now;
          toast.info("You don't have access to that page", {
            description: "Redirecting to your dashboard",
          });
        }

        navigate(homeRoute, { replace: true });
      }
    }
  }, [isLoading, user, path, canAccessRoute, getHomeRoute, navigate]);

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Checking permissions..." className="min-h-screen" />;
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Block render if no access (prevent network calls)
  if (!canAccessRoute(path)) {
    return null;
  }

  return <>{children}</>;
}
