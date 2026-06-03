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
import Box from "@mui/material/Box";

export default function PlatformLayout() {
  const { user } = useAuth();

  const { data: isPlatformAdmin, isLoading } = useQuery({
    queryKey: ["platform-admin", user?.id],
    queryFn: () => checkPlatformAdminRole(user!.id),
    enabled: !!user?.id,
  });

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
        <CircularProgress sx={{ height: 32, width: 32, animation: 'spin 1s linear infinite' }} />
      </Box>
    );
  }

  if (!isPlatformAdmin) {
    return <Navigate to="/" replace />;
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, p: 3 }}>
        <Outlet />
      </Box>
    </Box>
  );
}
