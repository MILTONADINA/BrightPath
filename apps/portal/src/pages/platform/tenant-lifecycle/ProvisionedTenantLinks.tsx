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

const INVITATIONS = '/platform-admin/administrator-invitations';

interface ProvisionedTenantLinksProps {
  tenantId: string;
  schoolIds: string[];
  onDraftOffer?: (tenantId: string) => void;
}

export function ProvisionedTenantLinks({ tenantId, schoolIds, onDraftOffer }: ProvisionedTenantLinksProps) {
  const mayInvite = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/administrator-invitations']);
  const mayActivate = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/tenants/:id/lifecycle']);
  const mayRestrict = useIsOperationAdmitted(NAV_OPERATION_BINDINGS['/platform-admin/tenants/:id/restriction']);
  if (!mayInvite && !mayActivate && !mayRestrict) return null;
  return (
    <Box component="nav" aria-label="This tenant" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
      {mayInvite && schoolIds.map((schoolId, index) => (
        // The identifiers travel as navigation state: they are never in the address.
        <Button key={schoolId} component={RouterLink} to={INVITATIONS} state={{ tenantId, schoolId }}
          variant="contained" sx={{ minHeight: 48 }}>
          {schoolIds.length > 1 ? `Invite the first administrator (school ${index + 1})` : 'Invite the first administrator'}
        </Button>
      ))}
      {mayActivate && onDraftOffer && (
        <Button onClick={() => onDraftOffer(tenantId)} variant="outlined" sx={{ minHeight: 48 }}>
          Draft an offer
        </Button>
      )}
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
