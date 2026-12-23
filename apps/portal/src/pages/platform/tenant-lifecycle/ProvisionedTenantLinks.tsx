/**
 * Feature 41 FR-010.a: the way from a tenant just set up to its own pages. Each
 * link shows only when the page's binding admits the operator (presentation
 * only; the server re-checks every operation).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router-dom';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { tenantLifecyclePath, tenantRestrictionPath } from '@/pages/platform/tenantLifecycleLinks';

export function ProvisionedTenantLinks({ tenantId }: { tenantId: string }) {
  const mayActivate = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/tenants/:id/lifecycle']);
  const mayRestrict = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/tenants/:id/restriction']);
  if (!mayActivate && !mayRestrict) return null;
  return (
    <Box component="nav" aria-label="This tenant" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {mayActivate && (
        <Button component={RouterLink} to={tenantLifecyclePath(tenantId)} variant="outlined" sx={{ minHeight: 48 }}>
          Subscription and lifecycle
        </Button>
      )}
      {mayRestrict && (
        <Button component={RouterLink} to={tenantRestrictionPath(tenantId)} variant="outlined" sx={{ minHeight: 48 }}>
          Restrict or restore
        </Button>
      )}
    </Box>
  );
}
