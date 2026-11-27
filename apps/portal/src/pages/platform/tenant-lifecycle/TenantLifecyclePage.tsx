/**
 * Route page for Platform > Tenants > Lifecycle (feature 14, US-14.4 / FR-011).
 * Route: /platform-admin/tenants/lifecycle. The per-tenant path
 * /platform-admin/tenants/:id/lifecycle belongs to the feature 36 lifecycle
 * screen (activation, trial, suspension); registering this page there too
 * shadowed that screen, so it is not registered there. The route guard is
 * presentation only; the backend `tenant.archive` / `tenant.restore`
 * capabilities and lifecycle edges decide.
 */
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useParams } from 'react-router-dom';
import { DashboardLayout } from '@/components/DashboardLayout';
import { COPY } from './tenant-lifecycle-copy';
import { TenantLifecyclePanel } from './TenantLifecyclePanel';

export default function TenantLifecyclePage() {
  const { tenantId = '' } = useParams<{ tenantId?: string }>();
  return (
    <DashboardLayout>
      <Box sx={{ display: 'grid', gap: 2, p: { xs: 2, md: 3 }, maxWidth: 960 }}>
        <Box>
          <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
            {COPY.lifecycle.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {COPY.lifecycle.description}
          </Typography>
        </Box>
        <TenantLifecyclePanel initialTenantId={tenantId} />
      </Box>
    </DashboardLayout>
  );
}
