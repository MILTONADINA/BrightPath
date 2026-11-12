/**
 * feature-17 shared screen states (FR-007): loading, empty, error with request
 * id, offline banner with no queued write, denied and disabled. Every state is
 * announced to assistive technology and never relies on colour alone.
 */
import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import type { EmploymentError } from './employmentErrors';

/** Long and multi-part names wrap; no name-order assumption (BP-GLOBAL-AC-009). */
export const wrapTextSx = { overflowWrap: 'anywhere', wordBreak: 'break-word' } as const;

export function EmploymentLoading({ label }: { label: string }) {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 3 }}
    >
      <CircularProgress size={20} aria-hidden="true" />
      <Typography variant="body2">{label}</Typography>
    </Box>
  );
}

export function EmploymentEmpty({ children }: { children: ReactNode }) {
  return (
    <Box role="status" sx={{ py: 3 }}>
      <Typography variant="body2" color="text.secondary" sx={wrapTextSx}>
        {children}
      </Typography>
    </Box>
  );
}

/** Online-only: this page saves nothing locally and queues nothing (FR-006). */
export function EmploymentOfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" role="status" aria-live="polite" sx={{ mb: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      Nothing on this page is saved, stored or queued while offline. Changes can only be sent once
      you are back online. Unsaved input is lost if this tab or device is closed.
    </Alert>
  );
}

export function EmploymentErrorAlert({
  error,
  onRetry,
  retryLabel = 'Try again',
}: {
  error: EmploymentError;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <Alert
      severity="error"
      role="alert"
      sx={{ mb: 2 }}
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            {retryLabel}
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>Not completed</AlertTitle>
      <Box component="span" sx={wrapTextSx}>
        {error.message}
      </Box>
      {error.requestId && (
        <Typography variant="caption" component="p" sx={{ mt: 0.5, ...wrapTextSx }}>
          Request reference: <Box component="code">{error.requestId}</Box>
        </Typography>
      )}
    </Alert>
  );
}

/**
 * Denied: states no access and nothing else, so it never reveals whether
 * data exists (Screen Requirements, Staff detail).
 */
export function EmploymentDenied({ label = 'You do not have access to this information.' }: { label?: string }) {
  return (
    <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 3 }}>
      <LockOutlinedIcon aria-hidden="true" fontSize="small" />
      <Typography variant="body2">{label}</Typography>
    </Box>
  );
}

/** RELEASE.OPERATION.DISABLED / RELEASE_AUTHORITY_UNAVAILABLE: no success path is reachable. */
export function EmploymentDisabled({ what }: { what: string }) {
  return (
    <Box
      role="status"
      data-testid="employment-disabled"
      sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, py: 3 }}
    >
      <BlockOutlinedIcon aria-hidden="true" fontSize="small" sx={{ mt: 0.25 }} />
      <Typography variant="body2" sx={wrapTextSx}>
        {what} is not available in this release.
      </Typography>
    </Box>
  );
}

/** Format a server date or instant without locale assumptions: YYYY-MM-DD. */
export function isoDate(value: string | null | undefined): string {
  return value ? value.slice(0, 10) : '-';
}
