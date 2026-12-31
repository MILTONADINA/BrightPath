/**
 * Feature 41 FR-010.b: the invitation page opened without a tenant. It says where
 * to start and cannot send; it offers no field for an identifier. No list route
 * admits the operator's stored grant, so there is nothing to pick from here.
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';

const PROVISIONING = '/platform-admin/tenants/provisioning';

export function AdministratorInvitationWithoutTenant() {
  const mayProvision = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/tenants/provisioning']);
  return (
    <Paper sx={{ maxWidth: 720, mx: 'auto', p: { xs: 2, sm: 3 } }}>
      <Typography component="h1" variant="h5" gutterBottom>Invite school administrator</Typography>
      <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Alert severity="info" id="invite-needs-tenant">
          Open this from a tenant you provisioned: the tenant and school are filled in from there.
        </Alert>
        {mayProvision && (
          <Button component={RouterLink} to={PROVISIONING} variant="outlined" sx={{ minHeight: 48 }}>
            Go to tenant provisioning
          </Button>
        )}
        <Button variant="contained" disabled aria-describedby="invite-needs-tenant" sx={{ minHeight: 48 }}>
          Invite administrator
        </Button>
      </Stack>
    </Paper>
  );
}
