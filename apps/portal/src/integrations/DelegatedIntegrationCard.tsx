import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardHeader from '@mui/material/CardHeader';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';

/**
 * Feature 73 (INV-SEC-023): delegated-provider integrations are backend-owned.
 *
 * This card never builds a provider authorization URL, never reads a token
 * and never calls a provider API. It reads the secret-free projection from
 * the backend and, only when the backend admits a connection, asks the
 * backend to start the ceremony and follows the redirect it returns. A
 * provider without an approved contract is a candidate with no controls.
 */

export type DelegatedProvider = 'google_classroom' | 'microsoft_teams' | 'zoom';

interface IntegrationProjection {
  id: string;
  provider: string;
  is_active: boolean | null;
  custody_status?: string | null;
  oauth_status?: string | null;
}

const STATUS_LABEL: Record<string, string> = {
  CANDIDATE: 'Candidate (no approved contract)',
  SANDBOX: 'Sandbox',
  LIVE_PENDING_RELEASE: 'Candidate (no approved contract)',
  ENABLED: 'Live',
  NEEDS_REVALIDATION: 'Needs re-authorization',
  DISABLED: 'Disabled by operator',
};

function statusLabel(row: IntegrationProjection | null): string {
  if (!row) return STATUS_LABEL.CANDIDATE;
  return STATUS_LABEL[row.custody_status ?? 'CANDIDATE'] ?? STATUS_LABEL.CANDIDATE;
}

/** A connect control exists only for a backend-admitted, non-candidate status. */
function connectable(row: IntegrationProjection | null): boolean {
  return row?.custody_status === 'ENABLED' || row?.custody_status === 'SANDBOX';
}

export function DelegatedIntegrationCard(props: {
  provider: DelegatedProvider;
  title: string;
  description: string;
}) {
  const { provider, title, description } = props;
  const online = useOnlineStatus();
  const [startError, setStartError] = useState<string | null>(null);
  const [accountRef, setAccountRef] = useState('');
  const connectRef = useRef<HTMLButtonElement>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['delegated-integration', provider],
    queryFn: async () => {
      const res = await backendApi.get<IntegrationProjection | null>(
        `/integrations/provider/${provider}`,
      );
      return res.data ?? null;
    },
    staleTime: 30_000,
  });

  const connect = async () => {
    setStartError(null);
    try {
      const res = await backendApi.post<{ redirect_url: string }>(
        `/integrations/oauth/${provider}/start`,
        { account_ref: accountRef.trim() },
      );
      window.location.assign(res.data.redirect_url);
    } catch {
      setStartError('This connection is not available right now.');
      connectRef.current?.focus();
    }
  };

  return (
    <Card variant="outlined">
      <CardHeader title={title} subheader={description} />
      <CardContent>
        {!online && (
          <Alert severity="info" sx={{ mb: 2 }}>
            You are offline. Integration settings need a connection.
          </Alert>
        )}
        {isLoading ? (
          <Skeleton variant="rounded" height={48} aria-label="Loading integration status" />
        ) : isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void refetch()}>
                Retry
              </Button>
            }
          >
            Could not load this integration.
          </Alert>
        ) : (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Chip label={statusLabel(data ?? null)} variant="outlined" />
            {connectable(data ?? null) ? (
              <>
                <TextField
                  size="small"
                  label="Provider account"
                  value={accountRef}
                  onChange={(e) => setAccountRef(e.target.value)}
                  inputProps={{ maxLength: 200 }}
                />
                <Button
                  ref={connectRef}
                  variant="contained"
                  disabled={!online || accountRef.trim().length === 0}
                  onClick={() => void connect()}
                >
                  Connect
                </Button>
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                This provider is not available for your school.
              </Typography>
            )}
          </Box>
        )}
        {startError && (
          <Alert severity="error" sx={{ mt: 2 }} role="alert">
            {startError}
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
