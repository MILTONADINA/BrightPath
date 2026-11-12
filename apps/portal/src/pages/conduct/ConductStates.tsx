/**
 * Shared states for the conduct workspace (feature 60, Screen Requirements):
 * loading skeleton, empty, error with safe retry, denied, offline, disabled and
 * the locked-partition row. Every state is announced as text, never by colour
 * alone (WCAG 2.2 AA).
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import CloudOffOutlinedIcon from '@mui/icons-material/CloudOffOutlined';
import type { ConductPartition } from '@/lib/api/disciplinary/conduct';
import { COPY, lockedPartitionText } from './conduct-copy';
import { classifyConductError } from './conduct-error';
import { visuallyHidden } from './conduct-paths';

export function ConductLoading({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Box role="status" aria-live="polite" aria-busy="true" sx={{ display: 'grid', gap: 1 }}>
      <Box component="span" sx={visuallyHidden}>{label}</Box>
      {Array.from({ length: rows }).map((_, index) => (
        <Skeleton key={index} variant="rounded" height={44} />
      ))}
    </Box>
  );
}

export function ConductEmpty({ text }: { text: string }) {
  return (
    <Box role="status" sx={{ py: 4, textAlign: 'center' }}>
      <Typography color="text.secondary">{text}</Typography>
    </Box>
  );
}

export function ConductDenied() {
  return (
    <Alert severity="info" icon={<LockOutlinedIcon />} role="status">
      {COPY.denied}
    </Alert>
  );
}

export function ConductOffline() {
  return (
    <Alert severity="warning" icon={<CloudOffOutlinedIcon />} role="status">
      {COPY.offline}
    </Alert>
  );
}

export function ConductDisabled() {
  return (
    <Alert severity="info" role="status">
      {COPY.disabled}
    </Alert>
  );
}

/** Renders the right state for a failed read; retry only re-reads, never writes. */
export function ConductQueryError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const info = classifyConductError(error);
  if (info.kind === 'denied') return <ConductDenied />;
  if (info.kind === 'offline') return <ConductOffline />;
  if (info.kind === 'disabled') return <ConductDisabled />;
  return (
    <Alert
      severity="warning"
      role="alert"
      action={
        <Button color="inherit" size="small" onClick={onRetry}>
          {COPY.retry}
        </Button>
      }
    >
      {info.gateText ?? COPY.error}
    </Alert>
  );
}

/** A withheld partition: names the purpose, never the content. */
export function LockedPartitionRow({ partition }: { partition: ConductPartition }) {
  return (
    <Box
      role="note"
      data-testid={`locked-${partition}`}
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        px: 1.5,
        py: 1,
        borderRadius: 1,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'action.hover',
      }}
    >
      <LockOutlinedIcon fontSize="small" aria-hidden="true" />
      <Typography variant="body2">
        <Box component="span" sx={{ fontWeight: 600, mr: 0.5 }}>Locked:</Box>
        {lockedPartitionText(partition)}
      </Typography>
    </Box>
  );
}
