/**
 * Feature 90 shared screen states (spec "States"): loading skeleton, not
 * configured, denied, conflict (stale version: reload), refused, error with
 * retry, and online-only. Each state carries text, never colour alone.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import type { ConfigError } from '@/lib/api/transcript-gpa-config';

export function ConfigSkeleton({ label }: { label: string }) {
  return (
    <Box role="status" aria-live="polite" aria-label={label} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Skeleton variant="text" width="40%" />
      <Skeleton variant="rectangular" height={32} />
      <Skeleton variant="rectangular" height={32} />
      <Skeleton variant="rectangular" height={32} />
    </Box>
  );
}

export function OnlineOnlyNotice() {
  return (
    <Alert severity="info" role="status">
      <AlertTitle>Online only</AlertTitle>
      You are offline. Grading scale and GPA configuration need a connection and are never queued for later.
    </Alert>
  );
}

interface ConfigErrorAlertProps {
  error: ConfigError;
  /** Shown for "not configured" in place of the server message. */
  notConfiguredText?: string;
  onRetry?: () => void;
  onReload?: () => void;
}

export function ConfigErrorAlert({ error, notConfiguredText, onRetry, onReload }: ConfigErrorAlertProps) {
  if (error.code === 'RELEASE.OPERATION.DISABLED') {
    return (
      <Alert severity="info" role="status">This is not available in your school&apos;s release.</Alert>
    );
  }
  switch (error.kind) {
    case 'not_configured':
      return (
        <Alert severity="info" role="status">
          <AlertTitle>Not configured</AlertTitle>
          {notConfiguredText ?? error.message}
        </Alert>
      );
    case 'denied':
      return (
        <Alert severity="warning" role="alert">
          <AlertTitle>Access denied</AlertTitle>
          You do not have permission for this action. Ask the registrar or academic office.
        </Alert>
      );
    case 'conflict':
      return (
        <Alert
          severity="warning"
          role="alert"
          action={onReload ? <Button color="inherit" size="small" onClick={onReload}>Reload</Button> : undefined}
        >
          <AlertTitle>Version changed</AlertTitle>
          {error.message || 'Someone else saved a newer version.'} Reload to see the version in force before trying again.
        </Alert>
      );
    case 'incomplete':
    case 'refused':
      return (
        <Alert severity="error" role="alert">
          <AlertTitle>Refused</AlertTitle>
          {error.message}
        </Alert>
      );
    case 'offline':
      return <OnlineOnlyNotice />;
    default:
      return (
        <Alert
          severity="error"
          role="alert"
          action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>Retry</Button> : undefined}
        >
          <AlertTitle>Could not load</AlertTitle>
          {error.message || 'Something went wrong.'}
        </Alert>
      );
  }
}
