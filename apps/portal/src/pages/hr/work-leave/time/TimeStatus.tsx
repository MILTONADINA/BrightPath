/**
 * Time and capture status surfaces (feature 43). Status is always text plus
 * icon (WCAG 2.2 AA). Offline uses the shared OfflineBanner from
 * ../assessments/WorkLeaveStatus.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import LockOutlined from '@mui/icons-material/LockOutlined';
import { timeErrorMessage, type TimeError } from './timeCopy';

interface TimeDeniedStateProps {
  title: string;
  error: TimeError;
}

/** Whole-screen denied state for a disabled operation or a missing capability. */
export function TimeDeniedState({ title, error }: TimeDeniedStateProps) {
  return (
    <Box component="section" aria-labelledby="work-leave-time-denied-title" sx={{ py: 6, textAlign: 'center' }}>
      <LockOutlined aria-hidden sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
      <Typography id="work-leave-time-denied-title" component="h2" variant="h6" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" data-testid="work-leave-time-denied">
        {timeErrorMessage(error)}
      </Typography>
    </Box>
  );
}

interface TimeInlineErrorProps {
  error: TimeError;
  action?: ReactNode;
}

/** Inline, code-discriminated error. Conflicts and no-answer are warnings. */
export function TimeInlineError({ error, action }: TimeInlineErrorProps) {
  const warning = error.kind === 'stale' || error.kind === 'offline';
  return (
    <Alert
      severity={warning ? 'warning' : 'error'}
      role="alert"
      data-error-kind={error.kind}
      action={action}
      sx={{ mb: 2 }}
    >
      {timeErrorMessage(error)}
    </Alert>
  );
}
