/**
 * Shared feature-43 status surfaces: denied, offline and inline error states.
 * Status is always text plus icon (WCAG 2.2 AA; spec "Accessibility").
 */
import { useEffect, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import LockOutlined from '@mui/icons-material/LockOutlined';
import CloudOffOutlined from '@mui/icons-material/CloudOffOutlined';
import { workLeaveErrorMessage, type WorkLeaveError } from './workLeaveErrors';

/** Tracks browser connectivity. Feature 43 is connected-only (nothing saved locally). */
export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine !== false,
  );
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

export function OfflineBanner() {
  return (
    <Alert severity="warning" icon={<CloudOffOutlined aria-hidden />} role="status" sx={{ mb: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      This screen works only while connected. Nothing is saved on this device; actions are
      available again when you reconnect.
    </Alert>
  );
}

interface DeniedStateProps {
  title: string;
  error: WorkLeaveError;
  subject: 'timesheet' | 'assessment';
}

/** Whole-screen denied state for a disabled operation or a missing capability. */
export function DeniedState({ title, error, subject }: DeniedStateProps) {
  return (
    <Box component="section" aria-labelledby="work-leave-denied-title" sx={{ py: 6, textAlign: 'center' }}>
      <LockOutlined aria-hidden sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
      <Typography id="work-leave-denied-title" component="h2" variant="h6" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" data-testid="work-leave-denied">
        {workLeaveErrorMessage(error, subject)}
      </Typography>
    </Box>
  );
}

interface InlineErrorProps {
  error: WorkLeaveError;
  subject: 'timesheet' | 'assessment';
  action?: ReactNode;
}

/** Inline, code-discriminated error. Conflicts are warnings; the rest are errors. */
export function InlineError({ error, subject, action }: InlineErrorProps) {
  const warning =
    error.kind === 'stale' ||
    error.kind === 'conflictOfInterest' ||
    error.kind === 'reviewRequired' ||
    error.kind === 'offline';
  return (
    <Alert
      severity={warning ? 'warning' : 'error'}
      role="alert"
      data-error-kind={error.kind}
      action={action}
      sx={{ mb: 2 }}
    >
      {workLeaveErrorMessage(error, subject)}
    </Alert>
  );
}

interface RefreshActionProps {
  onRefresh: () => void;
  disabled?: boolean;
}

export function RefreshAction({ onRefresh, disabled }: RefreshActionProps) {
  return (
    <Button color="inherit" size="small" onClick={onRefresh} disabled={disabled} sx={{ minHeight: 48 }}>
      Refresh
    </Button>
  );
}
