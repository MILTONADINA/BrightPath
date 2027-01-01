/**
 * Route page for Platform > Tenants > Provisioning (feature 14, US-14.4).
 * Route: /platform-admin/tenants/provisioning (registered by the integrator; see
 * .git/p5-stage/portal-operator-tenant-screens/wiring.md). The route guard is
 * presentation only; the backend `tenant.provision` capability decides.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link } from 'react-router-dom';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import Typography from '@mui/material/Typography';
import { DashboardLayout } from '@/components/DashboardLayout';
import { COPY } from './tenant-lifecycle-copy';
import { ProvisionedTenantLinks } from './ProvisionedTenantLinks';
import { ProvisioningStatusPanel } from './ProvisioningStatusPanel';

export default function ProvisioningStatusPage() {
  // The setup child inherits the operator-only menu entry. SV-2 authorizes
  // each catalogue call separately; provisioning never grants write access.
  const setup = '/platform-admin/tenants/provisioning';
  const variants = `${setup}/schema-variants`;
  // JP-2: the roster duty is asked by each call; this link only leads there.
  const profiles = `${setup}/jurisdiction-profiles`;
  const operator = useIsOperationAdmitted(NAV_OPERATION_BINDINGS[setup]);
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
        {operator && portalRouteInBuild(variants) && (
          <Button component={Link} to={variants} variant="outlined">Institution schema variants</Button>
        )}
        {operator && portalRouteInBuild(profiles) && (
          <Button component={Link} to={profiles} variant="outlined">Jurisdiction profiles</Button>
        )}
        <ProvisioningStatusPanel
          committedLinks={(tenantId, schoolIds) => (
            <ProvisionedTenantLinks tenantId={tenantId} schoolIds={schoolIds} />
          )}
        />
      </Box>
    </DashboardLayout>
  );
}
