/**
 * Platform admin: restrict or lift a tenant (feature 36 FR-022, US-36.3).
 * Operators only; the server enforces the capability and step-up. The
 * restriction to lift is named by the `restriction` search parameter (linked
 * from the tenant lifecycle timeline) or by the one just recorded here.
 */
import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import TenantRestrictionDialog, {
  type RestrictionMode,
  type RestrictionResult,
} from './TenantRestrictionDialog';
import { DENIED_COPY, OFFLINE_COPY, isDenied, isOnline, refusalMessage } from './lifecycle-screen-shared';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatInstant(iso: string | undefined | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export default function PlatformTenantRestrictionPage() {
  const { id: tenantId = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const linked = searchParams.get('restriction');
  const [restrictionId, setRestrictionId] = useState<string | undefined>(
    linked && UUID.test(linked) ? linked : undefined,
  );
  const [mode, setMode] = useState<RestrictionMode | null>(null);
  const [last, setLast] = useState<RestrictionResult | null>(null);
  const [online, setOnline] = useState(isOnline);

  useEffect(() => {
    const update = () => setOnline(isOnline());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  const tenant = useQuery({
    queryKey: ['platform', 'tenant', tenantId],
    enabled: UUID.test(tenantId),
    retry: false,
    queryFn: async () => {
      const response = await backendApi.get<{ id: string; name?: string | null }>(`/platform/tenants/${tenantId}`);
      return response.data;
    },
  });
  const tenantName = tenant.data?.name?.trim() ?? '';

  if (!UUID.test(tenantId)) {
    return <Alert severity="error" sx={{ m: 3 }}>This tenant was not found.</Alert>;
  }

  return (
    <Box sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">
        Tenant restriction
      </Typography>
      {!online && <Alert severity="warning" role="status">{OFFLINE_COPY}</Alert>}
      {tenant.isLoading ? (
        <Skeleton variant="rounded" height={120} aria-label="Loading tenant" />
      ) : tenant.isError ? (
        <Alert severity={isDenied(tenant.error) ? 'info' : 'error'}>
          {isDenied(tenant.error) ? DENIED_COPY : refusalMessage(tenant.error)}
        </Alert>
      ) : tenantName === '' ? (
        <Alert severity="error">This tenant has no name to confirm against, so it cannot be restricted here.</Alert>
      ) : (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">{tenantName}</Typography>
            {last && (
              <Alert severity="info" role="status" icon={<BlockOutlined />}>
                {last.state === 'cancelled'
                  ? 'The scheduled restriction was cancelled before it started.'
                  : last.state === 'lifted' || last.lift_effective_at
                    ? `Restriction lifted from ${formatInstant(last.lift_effective_at ?? last.effective_at)}.`
                    : `Restricted from ${formatInstant(last.effective_at)}. Your data is kept. You can still export it and contact support.`}
              </Alert>
            )}
            {restrictionId && (
              <Chip label="A restriction is selected for lifting" variant="outlined" sx={{ alignSelf: 'flex-start' }} />
            )}
            <Stack direction="row" spacing={2}>
              <Button variant="contained" color="warning" disabled={!online} onClick={() => setMode('restrict')}>
                Restrict or suspend
              </Button>
              <Button variant="outlined" disabled={!online || !restrictionId} onClick={() => setMode('lift')}>
                Lift restriction
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}
      {mode && (
        <TenantRestrictionDialog
          open
          mode={mode}
          tenantId={tenantId}
          tenantName={tenantName}
          restrictionId={restrictionId}
          onClose={() => setMode(null)}
          onDone={(result) => {
            setLast(result);
            if (mode === 'restrict' && result?.id) setRestrictionId(result.id);
            setMode(null);
          }}
        />
      )}
    </Box>
  );
}
