import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AuditSearchPanel } from '@/components/tenant-isolation/AuditSearchPanel';

/**
 * Feature 37 FR-002 / US-37.1 (LB-06-F09, O-37-1): the platform operator's
 * audit search covers control-plane facts only (tenant provisioning,
 * activation, restriction and lift, plan and entitlement changes). The scope
 * is derived by the backend for a global platform_admin; school-content
 * events are neither listed nor counted, and no payload is returned.
 */
export default function OperatorControlPlaneAuditSearch() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>
          Control-plane audit search
        </Typography>
        <Typography sx={{ color: 'text.secondary' }}>
          Platform control-plane facts across tenants. School content is not searchable from this view.
        </Typography>
      </Box>
      <AuditSearchPanel scope="operator" />
    </Box>
  );
}
