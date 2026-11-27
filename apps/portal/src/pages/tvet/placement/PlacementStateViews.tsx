/** Loading, error, denied and refusal views shared by the placement detail panels. */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import type { PlacementError } from './placementErrors';

export function PlacementDetailSkeleton() {
  return (
    <Box aria-busy="true" aria-label="Loading placement" sx={{ p: 2 }}>
      <Skeleton variant="text" width="40%" height={40} />
      <Skeleton variant="rectangular" height={72} sx={{ my: 2 }} />
      <Skeleton variant="rectangular" height={240} />
    </Box>
  );
}

export function PanelSkeleton({ label }: { label: string }) {
  return (
    <Box aria-busy="true" aria-label={label}>
      <Skeleton variant="text" width="30%" />
      <Skeleton variant="rectangular" height={96} />
    </Box>
  );
}

const SEVERITY: Partial<Record<PlacementError['kind'], 'warning' | 'info'>> = {
  stale: 'warning',
  evidence_stale: 'warning',
  under_review: 'warning',
  schema_unconfigured: 'info',
  disabled: 'info',
};

const TITLE: Partial<Record<PlacementError['kind'], string>> = {
  denied: 'Access denied',
  stale: 'This placement changed',
  evidence_stale: 'Evidence changed',
  under_review: 'Under review',
  conflicted: 'Conflict of interest',
  evidence_gap: 'Evidence missing',
  schema_mismatch: 'Schema mismatch',
  disabled: 'Not enabled',
  indeterminate: 'Not confirmed',
};

export interface RefusalAlertProps {
  error: PlacementError;
  onReload?: () => void;
  onRetry?: () => void;
}

/** One typed refusal, announced to assistive tech, with the next action. */
export function RefusalAlert({ error, onReload, onRetry }: RefusalAlertProps) {
  const reload = error.kind === 'stale' || error.kind === 'evidence_stale' || error.kind === 'result_blocked' || error.kind === 'appeal_blocked';
  return (
    <Alert
      severity={SEVERITY[error.kind] ?? 'error'}
      role="alert"
      sx={{ my: 2 }}
      action={
        reload && onReload ? (
          <Button color="inherit" size="small" onClick={onReload} sx={{ minHeight: 48 }}>Reload</Button>
        ) : error.retrySameIntent && onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 48 }}>Try again</Button>
        ) : undefined
      }
    >
      {TITLE[error.kind] && <AlertTitle>{TITLE[error.kind]}</AlertTitle>}
      {error.message}
    </Alert>
  );
}

export function LoadErrorView({ error, onRetry }: { error: PlacementError; onRetry: () => void }) {
  if (error.kind === 'denied' || error.kind === 'not_found' || error.kind === 'disabled') {
    return <RefusalAlert error={error} />;
  }
  return (
    <Alert
      severity="error"
      role="alert"
      action={<Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 48 }}>Retry</Button>}
    >
      <AlertTitle>Could not load</AlertTitle>
      Something went wrong while loading. Check your connection and retry.
    </Alert>
  );
}
