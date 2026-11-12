/**
 * Shared states for the feature-16 screens: loading, empty, error, denied and
 * offline, plus a status chip that never relies on colour alone (WCAG 2.2 AA
 * 1.4.1): every chip carries an icon and a text label.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import { OFFLINE_MESSAGE, errorMessage, statusLabel, type EmploymentErrorKind } from '../employmentErrors';

/** Tracks browser connectivity; employment operations are online-only. */
export function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
}

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 3 }}>
      <CircularProgress size={20} aria-hidden="true" />
      <Typography>{label}…</Typography>
    </Box>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Box role="status" sx={{ py: 3, display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
      <InfoOutlinedIcon aria-hidden="true" sx={{ mt: 0.25, color: 'text.secondary' }} />
      <Box>
        <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
        {children && <Typography sx={{ color: 'text.secondary', mt: 0.5 }}>{children}</Typography>}
      </Box>
    </Box>
  );
}

export function DeniedState({ title = 'Not available' }: { title?: string }) {
  return (
    <Alert severity="info" icon={<LockOutlinedIcon aria-hidden="true" />} data-testid="denied-state">
      <AlertTitle>{title}</AlertTitle>
      {errorMessage('denied')}
    </Alert>
  );
}

export function OfflineState() {
  return (
    <Alert severity="warning" icon={<CloudOffIcon aria-hidden="true" />} role="status" data-testid="offline-state">
      <AlertTitle>You are offline</AlertTitle>
      {OFFLINE_MESSAGE}
    </Alert>
  );
}

/** Announced error with an optional retry. Focus moves to it so screen readers read it. */
export function ErrorState({
  kind,
  onRetry,
  children,
}: {
  kind: EmploymentErrorKind;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [kind]);
  if (kind === 'denied') return <DeniedState />;
  if (kind === 'offline') {
    return (
      <Alert
        severity="warning"
        icon={<CloudOffIcon aria-hidden="true" />}
        role="alert"
        data-testid="offline-state"
        action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Try again</Button> : undefined}
      >
        <AlertTitle>Could not reach the server</AlertTitle>
        {OFFLINE_MESSAGE}
      </Alert>
    );
  }
  return (
    <Alert
      ref={ref}
      tabIndex={-1}
      severity="error"
      role="alert"
      data-testid="error-state"
      action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Try again</Button> : undefined}
    >
      <AlertTitle>Something did not go through</AlertTitle>
      {errorMessage(kind)}
      {children}
    </Alert>
  );
}

function iconFor(status: string) {
  if (status === 'done' || status === 'closed') return <CheckCircleOutlineIcon aria-hidden="true" />;
  if (status === 'interrupted') return <PauseCircleOutlineIcon aria-hidden="true" />;
  return <HourglassEmptyIcon aria-hidden="true" />;
}

/** Status chip: icon + text, outlined so meaning never depends on colour. */
export function StatusChip({ status }: { status: string }) {
  const label = statusLabel(status);
  return (
    <Chip
      icon={iconFor(status)}
      label={label}
      variant="outlined"
      size="small"
      aria-label={`Status: ${label}`}
      data-testid="status-chip"
    />
  );
}

/** Form error summary: announced, focused on appearance, each entry links to its field. */
export function ErrorSummary({ errors }: { errors: { field: string; message: string }[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (errors.length > 0) ref.current?.focus();
  }, [errors]);
  if (errors.length === 0) return null;
  return (
    <Alert ref={ref} tabIndex={-1} severity="error" role="alert" aria-labelledby="error-summary-title" data-testid="error-summary">
      <AlertTitle id="error-summary-title">Please check {errors.length === 1 ? 'one thing' : `${errors.length} things`}</AlertTitle>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {errors.map((e) => (
          <li key={e.field}>
            <a href={`#${e.field}`}>{e.message}</a>
          </li>
        ))}
      </Box>
    </Alert>
  );
}
