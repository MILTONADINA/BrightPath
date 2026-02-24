/**
 * Platform Console Layout
 * Only accessible to platform_admin role
 * Business-only data - no school PII
 */

import { Navigate, Outlet } from "react-router-dom";
import CircularProgress from "@mui/material/CircularProgress";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { checkPlatformAdminRole } from "@/lib/api/platform";

export default function PlatformLayout() {
  const { user } = useAuth();

  const { data: isPlatformAdmin, isLoading } = useQuery({
    queryKey: ["platform-admin", user?.id],
    queryFn: () => checkPlatformAdminRole(user!.id),
    enabled: !!user?.id,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <CircularProgress className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!isPlatformAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto p-6">
        <Outlet />
      </div>
    </div>
  );
}
