import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import {
  COHORT_EXPORT_ERROR_MESSAGES,
  classifyCohortExportError,
} from '@/lib/cohort-exports/errors';

/**
 * US-52.2 distinct page states: loading, empty ("No exports yet"), error, offline
 * (explicit; nothing saved locally) and denied. Each has its own copy and test id so a
 * denial never looks like an empty list and offline never looks like an error.
 */

export type ExportPageStateKind = 'loading' | 'empty' | 'error' | 'offline' | 'denied';

export function exportPageStateFor(
  error: unknown,
  online: boolean,
): Exclude<ExportPageStateKind, 'loading' | 'empty'> {
  if (!online) return 'offline';
  const kind = classifyCohortExportError(error, online).kind;
  if (kind === 'offline') return 'offline';
  if (kind === 'denied' || kind === 'not_found' || kind === 'disabled' || kind === 'purpose_disabled') {
    return 'denied';
  }
  return 'error';
}

interface ExportPageStateProps {
  kind: ExportPageStateKind;
  error?: unknown;
  onRetry?: () => void;
  emptyAction?: ReactNode;
}

export function ExportPageState({ kind, error, onRetry, emptyAction }: ExportPageStateProps) {
  if (kind === 'loading') {
    return (
      <Box role="status" aria-live="polite" data-testid="exports-loading" sx={{ display: 'flex', gap: 2, alignItems: 'center', py: 4 }}>
        <CircularProgress size={24} aria-hidden />
        <Typography>Loading exports…</Typography>
      </Box>
    );
  }
  if (kind === 'empty') {
    return (
      <Box data-testid="exports-empty" sx={{ py: 4 }}>
        <Typography variant="h6" component="p">No exports yet</Typography>
        {emptyAction}
      </Box>
    );
  }
  if (kind === 'offline') {
    return (
      <Alert severity="warning" role="alert" data-testid="exports-offline">
        {COHORT_EXPORT_ERROR_MESSAGES.offline}
      </Alert>
    );
  }
  if (kind === 'denied') {
    const message = classifyCohortExportError(error).message;
    return (
      <Alert severity="info" role="alert" data-testid="exports-denied">
        {message === COHORT_EXPORT_ERROR_MESSAGES.unknown ? COHORT_EXPORT_ERROR_MESSAGES.denied : message}
      </Alert>
    );
  }
  return (
    <Alert
      severity="error"
      role="alert"
      data-testid="exports-error"
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry} sx={{ minHeight: 24, minWidth: 24 }}>
            Try again
          </Button>
        ) : undefined
      }
    >
      {classifyCohortExportError(error).message}
    </Alert>
  );
}

export default ExportPageState;
