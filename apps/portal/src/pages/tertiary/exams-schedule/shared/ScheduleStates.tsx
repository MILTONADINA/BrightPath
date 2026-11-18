/**
 * Shared loading / empty / error / denied / offline states for the feature 87
 * scheduling screens. Status is always text plus an icon, never colour alone.
 */
import type { ReactElement, ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ErrorOutlineOutlined from '@mui/icons-material/ErrorOutlineOutlined';
import HelpOutlineOutlined from '@mui/icons-material/HelpOutlineOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined';
import WifiOffOutlined from '@mui/icons-material/WifiOffOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import { toScheduleApiError } from '@/lib/api/tertiary-exams-schedule';
import { useOnline } from './useOnline';

export function LoadingRows({ rows = 4, label }: { rows?: number; label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-label={label} sx={{ py: 1 }}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rectangular" height={36} sx={{ mb: 1, borderRadius: 1 }} />
      ))}
    </Box>
  );
}

export function EmptyMessage({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ py: 4, textAlign: 'center' }}>
      <Typography color="text.secondary">{children}</Typography>
    </Box>
  );
}

/**
 * Typed error with correlation id. Denied (403/404) never states whether the
 * record exists; a disabled release operation says so plainly.
 */
export function ErrorPanel({
  error,
  onRetry,
  context,
}: {
  error: unknown;
  onRetry?: () => void;
  context?: string;
}) {
  const e = toScheduleApiError(error);
  const retry = onRetry ? (
    <Button color="inherit" size="small" onClick={onRetry}>
      Try again
    </Button>
  ) : undefined;
  const ref = e.correlationId ? (
    <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
      Reference: <Box component="span" sx={{ fontFamily: 'monospace' }}>{e.correlationId}</Box>
    </Typography>
  ) : null;

  if (e.kind === 'denied') {
    return (
      <Alert severity="info" icon={<LockOutlined />} role="alert">
        <AlertTitle>Not available</AlertTitle>
        This {context ?? 'information'} is not available to you. If you need it,
        ask an exam-office administrator to review your access.
        {ref}
      </Alert>
    );
  }
  if (e.kind === 'disabled') {
    return (
      <Alert severity="info" icon={<LockOutlined />} role="alert">
        <AlertTitle>Not enabled</AlertTitle>
        This operation is not enabled for your institution yet.
        {ref}
      </Alert>
    );
  }
  if (e.kind === 'offline') {
    return (
      <Alert severity="warning" icon={<WifiOffOutlined />} role="alert" action={retry}>
        <AlertTitle>No connection</AlertTitle>
        {e.message}
      </Alert>
    );
  }
  const title =
    e.kind === 'conflict'
      ? 'Conflict'
      : e.kind === 'invalid'
        ? 'Request refused'
        : e.kind === 'rate_limited'
          ? 'Too many requests'
          : 'Something went wrong';
  return (
    <Alert severity="error" role="alert" action={retry}>
      <AlertTitle>{title}</AlertTitle>
      {e.message}
      <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
        Code: <Box component="span" sx={{ fontFamily: 'monospace' }}>{e.code}</Box>
      </Typography>
      {ref}
    </Alert>
  );
}

/** Explains a 409 on a publication or lifecycle write. */
export function StaleReferenceHint() {
  return (
    <Typography variant="body2" sx={{ mt: 1 }}>
      A conflict means something you are relying on changed after you loaded it
      (for example a venue, interval, component or version). Nothing was
      published or changed. Reload, review the current state and try again.
    </Typography>
  );
}

/** Online-only notice; these screens hold no cached business data. */
export function OnlineOnlyNotice() {
  const online = useOnline();
  if (online) return null;
  return (
    <Alert severity="warning" icon={<WifiOffOutlined />} role="status">
      You are offline. Scheduling screens work only with a connection; nothing
      here is saved or queued while offline.
    </Alert>
  );
}

export type Tone = 'ok' | 'pending' | 'warning' | 'blocked' | 'unknown';

const TONE: Record<Tone, { icon: ReactElement; color: 'success' | 'info' | 'warning' | 'error' | 'default' }> = {
  ok: { icon: <CheckCircleOutlined />, color: 'success' },
  pending: { icon: <HourglassEmptyOutlined />, color: 'info' },
  warning: { icon: <WarningAmberOutlined />, color: 'warning' },
  blocked: { icon: <ErrorOutlineOutlined />, color: 'error' },
  unknown: { icon: <HelpOutlineOutlined />, color: 'default' },
};

/** Status chip: the label text carries the meaning; icon and colour reinforce it. */
export function StatusChip({ label, tone }: { label: string; tone: Tone }) {
  const t = TONE[tone];
  return <Chip size="small" variant="outlined" icon={t.icon} color={t.color} label={label} />;
}
