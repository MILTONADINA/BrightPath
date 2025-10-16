import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getRequiredRole } from "@/routes/role-map";
import { LoadingSpinner } from "./shared/LoadingSpinner";

interface RBACRouteProps {
  children: ReactNode;
  path: string;
}

/**
 * Route wrapper that enforces role-based access control
 * Uses the role-map to determine required roles for each route
 */
export function RBACRoute({ children, path }: RBACRouteProps) {
  const { user, isLoading, hasRole } = useAuth();
  const location = useLocation();
  const requiredRole = getRequiredRole(path);

  if (isLoading) {
    return <LoadingSpinner size="lg" text="Checking permissions..." className="min-h-screen" />;
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // If no role required, allow access
  if (!requiredRole) {
    return <>{children}</>;
  }

  // Check if user has required role
  if (!hasRole(requiredRole)) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center space-y-4">
          <h1 className="text-2xl font-bold text-destructive">Access Denied</h1>
          <p className="text-muted-foreground">
            You do not have permission to access this page.
          </p>
          <p className="text-sm text-muted-foreground">
            Required role: <span className="font-medium">{requiredRole}</span>
          </p>
          <button
            onClick={() => window.history.back()}
            className="text-primary hover:underline"
          >
            Go back
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
