/**
 * Route page for Platform > Tenants > Provisioning (feature 14, US-14.4).
 * Route: /platform-admin/tenants/provisioning (registered by the integrator; see
 * .git/p5-stage/portal-operator-tenant-screens/wiring.md). The route guard is
 * presentation only; the backend `tenant.provision` capability decides.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { DashboardLayout } from '@/components/DashboardLayout';
import { COPY } from './tenant-lifecycle-copy';
import { OperatorSetupSections } from './OperatorSetupSections';
import { ProvisionedTenantLinks } from './ProvisionedTenantLinks';
import { ProvisioningStatusPanel } from './ProvisioningStatusPanel';

export default function ProvisioningStatusPage() {
  const [draftFor, setDraftFor] = useState<{ tenantId: string }>();
  return (
    <DashboardLayout>
      <Box sx={{ display: 'grid', gap: 2, p: { xs: 2, md: 3 }, maxWidth: 960 }}>
        <Box>
          <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
            {COPY.provisioning.title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {COPY.provisioning.description}
          </Typography>
        </Box>
        <ProvisioningStatusPanel
          committedLinks={(tenantId, schoolIds) => (
            <ProvisionedTenantLinks
              tenantId={tenantId}
              schoolIds={schoolIds}
              onDraftOffer={(id) => setDraftFor({ tenantId: id })}
            />
          )}
        />
        <OperatorSetupSections draftFor={draftFor} />
      </Box>
    </DashboardLayout>
  );
}
