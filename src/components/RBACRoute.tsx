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
  const { user, isLoading, hasRole, roles } = useAuth();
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

  // Check if user has required role - if not, redirect to appropriate dashboard
  if (!hasRole(requiredRole)) {
    // Determine where to redirect based on user's actual roles
    const userRolesList = roles?.map(r => r.role) || [];
    
    let redirectPath = "/dashboard";
    if (userRolesList.includes("owner")) {
      redirectPath = "/owner/console";
    } else if (userRolesList.includes("platform_admin")) {
      redirectPath = "/platform-admin";
    } else if (userRolesList.includes("school_admin")) {
      redirectPath = "/school-admin/institutions";
    } else if (userRolesList.includes("parent")) {
      redirectPath = "/parent-dashboard";
    }
    
    return <Navigate to={redirectPath} replace />;
  }

  return <>{children}</>;
}
