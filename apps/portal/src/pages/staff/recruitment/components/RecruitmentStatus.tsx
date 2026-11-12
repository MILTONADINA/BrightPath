/**
 * Shared presentational states for the recruitment pages (Screen Requirements:
 * loading, empty, error with correlation id, denied, offline). The offline
 * state never queues or replays anything: recruitment needs a connection.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { describeRecruitmentError } from './recruitment-error';

export function RecruitmentErrorAlert({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const view = describeRecruitmentError(error);
  const title = {
    denied: 'You do not have access to this recruitment step',
    offline: 'Recruitment needs a connection',
    disabled: 'Not available in this release',
    not_found: 'Not found',
    error: 'Something went wrong',
  }[view.kind];
  return (
    <Alert
      severity={view.kind === 'denied' || view.kind === 'disabled' ? 'warning' : 'error'}
      role="alert"
      action={onRetry && view.kind !== 'denied' && view.kind !== 'disabled'
        ? <Button color="inherit" size="small" onClick={onRetry}>Try again</Button>
        : undefined}
      data-testid={`recruitment-error-${view.kind}`}
    >
      <AlertTitle>{title}</AlertTitle>
      {view.message}
      {view.code && <Box component="span" sx={{ display: 'block', mt: 0.5 }}>Code: {view.code}</Box>}
      {view.correlationId && (
        <Box component="span" sx={{ display: 'block', mt: 0.5 }}>
          Reference: <Box component="code" sx={{ fontFamily: 'monospace' }}>{view.correlationId}</Box>
        </Box>
      )}
    </Alert>
  );
}

export function RecruitmentOfflineAlert() {
  return (
    <Alert severity="info" role="status" data-testid="recruitment-offline">
      <AlertTitle>Recruitment needs a connection</AlertTitle>
      Nothing is saved on this device. Reconnect to continue; nothing will be sent automatically.
    </Alert>
  );
}

interface GateProps {
  loading: boolean;
  error: unknown;
  empty?: boolean;
  emptyText?: string;
  onRetry?: () => void;
  children: ReactNode;
}

/** Renders exactly one of: offline, loading, error/denied, empty, or the content. */
export function RecruitmentStatusGate({ loading, error, empty, emptyText, onRetry, children }: GateProps) {
  const online = useOnlineStatus();
  if (!online) return <RecruitmentOfflineAlert />;
  if (loading) {
    return (
      <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 3 }}>
        <CircularProgress size={20} aria-hidden />
        <Typography>Loading…</Typography>
      </Box>
    );
  }
  if (error) return <RecruitmentErrorAlert error={error} onRetry={onRetry} />;
  if (empty) {
    return (
      <Typography sx={{ py: 3, color: 'text.secondary' }} data-testid="recruitment-empty">
        {emptyText ?? 'Nothing here yet.'}
      </Typography>
    );
  }
  return <>{children}</>;
}

export function RecruitmentPageHeader({ title, description }: { title: string; description: string }) {
  return (
    <Box sx={{ mb: 2 }}>
      <Typography component="h1" variant="h4" sx={{ fontWeight: 700 }}>{title}</Typography>
      <Typography sx={{ color: 'text.secondary' }}>{description}</Typography>
    </Box>
  );
}
