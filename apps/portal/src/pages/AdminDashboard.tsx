import { Alert, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilities } from '@/hooks/useCapabilities';
import { isNonReleaseBuildMode, portalRouteInBuild } from '@/routes/release-profile-routes';
import { FirstRunDashboard } from '@/components/dashboard/first-run/FirstRunDashboard';

/** Candidate page: the route owner must bind /admin/dashboard after integration. */
export default function AdminDashboard() {
  const { profile, user, isLoading } = useAuth();
  const { canAccessRoute, isCapabilityLoading } = useCapabilities();
  if (!isNonReleaseBuildMode()) {
    return <Alert severity="info">First-school setup is not available yet in this release.</Alert>;
  }
  if (isLoading || isCapabilityLoading) return <Typography role="status">Checking school access…</Typography>;
  const schoolId = profile?.organization_id ?? profile?.school_id;
  if (!profile?.tenant_id || !schoolId || !user?.id) {
    return <Alert severity="info">Your current school access could not be verified. Sign in again or ask your school administrator.</Alert>;
  }
  if (!canAccessRoute('/admin/dashboard')) {
    return <Alert severity="info">The school administrator dashboard is not available for your current access.</Alert>;
  }
  return <Stack spacing={2}>
    <FirstRunDashboard
      key={JSON.stringify([profile.tenant_id, schoolId, user.id])}
      scope={{ tenantId: profile.tenant_id, schoolId, personId: user.id }}
      canOpen={(path) => portalRouteInBuild(path) && canAccessRoute(path)}
    />
  </Stack>;
}
