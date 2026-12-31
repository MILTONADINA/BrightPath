/**
 * Organization address and domain (feature 36 US-36.5, FR-021, FR-024).
 * Desktop-first and online-only. The tenant in the path is only a namespace:
 * the server checks it against the caller's own verified tenant and the
 * deny-by-default claim grants (OWNER-GRANT-001; O-36-3 makes slugs
 * platform-assigned and defers custom domains), so a caller without a grant
 * sees the neutral denied state. Neither claim ever grants access.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { DENIED_COPY, OFFLINE_COPY } from '../lifecycle-screen-shared';
import DomainClaimPanel from './DomainClaimPanel';
import SlugClaimPanel from './SlugClaimPanel';
import { CLAIM_GRANTS_NO_ACCESS_COPY, useOnline } from './organization-screen-shared';
import OwnerStepUpGate from './OwnerStepUpGate';

export function AddressPage() {
  return <TenantClaimsPage panel="address" />;
}

export function DomainPage() {
  return <TenantClaimsPage panel="domain" />;
}

export default function TenantClaimsPage({ panel }: { panel?: 'address' | 'domain' }) {
  const { isLoading: loading, getCurrentTenantId } = useAuth();
  const online = useOnline();
  const tenantId = getCurrentTenantId();

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: 880 }}>
      <Typography variant="h4" component="h1">
        {panel === 'address' ? 'Web address' : panel === 'domain' ? 'Domain verification' : 'Organization address and domain'}
      </Typography>
      <Alert severity="info">{CLAIM_GRANTS_NO_ACCESS_COPY}</Alert>
      {!online && (
        <Alert severity="warning" role="status">
          {OFFLINE_COPY}
        </Alert>
      )}
      {loading ? (
        <Stack spacing={1} aria-label="Loading">
          <Skeleton variant="rounded" height={96} />
          <Skeleton variant="rounded" height={96} />
        </Stack>
      ) : tenantId === null ? (
        <Alert severity="info">{DENIED_COPY}</Alert>
      ) : (
        <OwnerStepUpGate key={tenantId}>
          {panel !== 'domain' && <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="slug-claim-heading">
            <Typography id="slug-claim-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
              Organization address
            </Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>
              Reserve a short address, then confirm it. An unconfirmed reservation expires.
            </Typography>
            <SlugClaimPanel tenantId={tenantId} />
          </Paper>}
          {panel !== 'address' && <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby="domain-claim-heading">
            <Typography id="domain-claim-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
              Custom domain
            </Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>
              Prove you control a domain by placing the challenge we give you in its DNS.
            </Typography>
            <DomainClaimPanel tenantId={tenantId} />
          </Paper>}
        </OwnerStepUpGate>
      )}
    </Box>
  );
}
