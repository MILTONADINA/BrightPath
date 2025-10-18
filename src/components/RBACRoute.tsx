import { ReactNode, useEffect } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useCapabilities } from "@/hooks/useCapabilities";
import { LoadingSpinner } from "./shared/LoadingSpinner";
import { toast } from "sonner";

interface RBACRouteProps {
  children: ReactNode;
  path: string;
}

/**
 * Route wrapper with strict role-based access control
 * Soft redirects unauthorized access with toast (no 403 page)
 */
export function RBACRoute({ children, path }: RBACRouteProps) {
  const { user, isLoading } = useAuth();
  const { canAccessRoute, getHomeRoute } = useCapabilities();
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    // Only check after loading complete and if user exists
    if (!isLoading && user && !canAccessRoute(path)) {
      // Soft redirect with friendly message
      const homeRoute = getHomeRoute();
      toast.info("You don't have access to that page", {
        description: "Redirecting to your dashboard",
      });
      navigate(homeRoute, { replace: true });
    }
  }, [isLoading, user, path, canAccessRoute, navigate, getHomeRoute]);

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
