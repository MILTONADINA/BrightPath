import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useCapabilities } from "@/hooks/useCapabilities";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { useAuth } from "@/contexts/AuthContext";
import { useEntitlements } from "@/hooks/useEntitlements";
import { prodConsole } from "@/lib/production-logger";
import { Box } from "@mui/material";
import AdminDashboard from './AdminDashboard';
import { isNonReleaseBuildMode } from '@/routes/release-profile-routes';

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

    prodConsole.log("[Dashboard] Current roles:", roles?.map(r => r.role));

    // Platform admins don't need entitlements (they don't have a tenant)
    // Redirect them immediately
    if (hasRole("platform_admin")) {
      prodConsole.log("[Dashboard] Redirecting platform_admin to /platform-admin");
      void navigate("/platform-admin", { replace: true }); // navigate result is handled by the router
      return;
    }

    // For other roles, wait for entitlements
    if (entitlementsLoading) return;

    const homeRoute = getHomeRoute();
    prodConsole.log("[Dashboard] getHomeRoute() returned:", homeRoute);

    if (isNonReleaseBuildMode() && homeRoute === '/admin/dashboard') return;
    if (homeRoute && homeRoute !== "/dashboard") {
      void navigate(homeRoute, { replace: true }); // navigate result is handled by the router
    }
  }, [authLoading, entitlementsLoading, navigate, getHomeRoute, roles, hasRole]);

  if (authLoading || entitlementsLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <LoadingSpinner />
      </Box>
    );
  }

  if (isNonReleaseBuildMode() && !hasRole('platform_admin') && getHomeRoute() === '/admin/dashboard') {
    return <AdminDashboard />;
  }

  // No authorized destination is a terminal state, not a redirect in progress.
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Box component="h1" sx={{ fontSize: '1.875rem', fontWeight: 700 }}>Dashboard</Box>
        <Box component="p" sx={{ color: 'text.secondary' }}>
          No dashboard destination is available for your current access. Ask your school administrator to review your access.
        </Box>
        <Box component="p" sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 1 }}>
          Current roles: {roles?.map(r => r.role).join(", ") || "None assigned"}
        </Box>
      </div>
    </Box>
  );
}
