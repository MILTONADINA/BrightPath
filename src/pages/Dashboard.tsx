import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useCapabilities } from "@/hooks/useCapabilities";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "@/hooks/useEntitlements";

/**
 * Main Dashboard Page
 * Routes users to their role-specific dashboard based on their capabilities
 */
export default function DashboardPage() {
  const navigate = useNavigate();
  const { isLoading: authLoading, roles, hasRole } = useAuth();
  const { isLoading: entitlementsLoading } = useEntitlements();
  const { getHomeRoute } = useCapabilities();

  useEffect(() => {
    // Wait for auth to complete
    if (authLoading) return;

    // Debug: Log current roles
    console.warn("[Dashboard] Current roles:", roles?.map(r => r.role));
    console.warn("[Dashboard] hasRole('platform_admin'):", hasRole("platform_admin"));
    console.warn("[Dashboard] entitlementsLoading:", entitlementsLoading);

    // Platform admins don't need entitlements (they don't have a tenant)
    // Redirect them immediately
    if (hasRole("platform_admin")) {
      console.warn("[Dashboard] Redirecting platform_admin to /platform-admin");
      navigate("/platform-admin", { replace: true });
      return;
    }

    // For other roles, wait for entitlements
    if (entitlementsLoading) return;

    const homeRoute = getHomeRoute();
    console.warn("[Dashboard] getHomeRoute() returned:", homeRoute);
    
    if (homeRoute && homeRoute !== "/dashboard") {
      navigate(homeRoute, { replace: true });
    }
  }, [authLoading, entitlementsLoading, navigate, getHomeRoute, roles, hasRole]);

  if (authLoading || entitlementsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner />
      </div>
    );
  }

  // Fallback: If no specific route found, show generic dashboard
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome to your SchoolHub dashboard. Redirecting to your role-specific dashboard...
        </p>
        <p className="text-sm text-muted-foreground mt-2">
          Current roles: {roles?.map(r => r.role).join(", ") || "Loading..."}
        </p>
      </div>
    </div>
  );
}

