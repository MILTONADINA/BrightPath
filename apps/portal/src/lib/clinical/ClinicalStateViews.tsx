/**
 * Shared clinical screen states (Feature 07, Screen Requirements).
 *
 * MUI v7 only. Every state is text plus icon, never colour alone, and async
 * outcomes are announced through live regions (WCAG 2.2 AA). The error code is
 * shown only as a support reference; no clinical content or learner identifier
 * appears in any of these states (FR-012).
 */

import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import CloudOffIcon from '@mui/icons-material/CloudOff';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import { CLINICAL_ERROR_COPY, type ClinicalError } from './clinical-errors';
import { clinicalSupportReference } from './clinical-unknown-state';

export const ONLINE_ONLY_COPY = "You're offline. Nothing was saved. Reconnect and try again.";

const TOUCH_TARGET = { minHeight: 48, minWidth: 48 } as const;

export function ClinicalLoading({ label = 'Loading clinical records' }: { label?: string }) {
  return (
    <Box
      role="status"
      aria-live="polite"
      sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 6, justifyContent: 'center' }}
    >
      <CircularProgress size={28} aria-hidden />
      <Typography>{label}…</Typography>
    </Box>
  );
}

export function ClinicalEmpty({ message }: { message: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 4, textAlign: 'center' }} role="status">
      <InfoOutlinedIcon aria-hidden sx={{ fontSize: 36, color: 'text.secondary' }} />
      <Typography variant="h6" component="p" sx={{ mt: 1 }}>
        {message}
      </Typography>
    </Paper>
  );
}

export function ClinicalDenied() {
  return (
    <Alert severity="warning" icon={<BlockIcon />} role="alert">
      <AlertTitle>No clinical access</AlertTitle>
      {CLINICAL_ERROR_COPY.denied}
    </Alert>
  );
}

export function ClinicalNotAvailable() {
  return (
    <Alert severity="info" icon={<InfoOutlinedIcon />} role="status">
      <AlertTitle>Not available</AlertTitle>
      {CLINICAL_ERROR_COPY.not_available}
    </Alert>
  );
}

export function ClinicalErrorState({
  error,
  onRetry,
}: {
  error: ClinicalError;
  onRetry?: () => void;
}) {
  return (
    <Alert
      severity="error"
      icon={<ErrorOutlineIcon />}
      role="alert"
      action={
        onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={TOUCH_TARGET}>
            Retry
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>Could not load</AlertTitle>
      {error.message}
      <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
        {clinicalSupportReference(error.code)}
      </Typography>
    </Alert>
  );
}

/**
 * Pick the screen state for a failed clinical read: release-disabled, denied,
 * not found, or an error with retry.
 */
export function ClinicalReadFailure({
  error,
  onRetry,
}: {
  error: ClinicalError;
  onRetry: () => void;
}) {
  if (error.kind === 'not_available') return <ClinicalNotAvailable />;
  if (error.kind === 'denied') return <ClinicalDenied />;
  if (error.kind === 'not_found') {
    return (
      <Alert severity="info" icon={<InfoOutlinedIcon />} role="status">
        {CLINICAL_ERROR_COPY.not_found}
      </Alert>
    );
  }
  return <ClinicalErrorState error={error} onRetry={onRetry} />;
}

/** Shown whenever the device is offline: clinical work is online only. */
export function ClinicalOnlineOnlyBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" icon={<CloudOffIcon />} role="alert" sx={{ mb: 2 }}>
      <AlertTitle>Online only</AlertTitle>
      {ONLINE_ONLY_COPY}
    </Alert>
  );
}

/**
 * Banner for a refused or unconfirmed mutation, with the typed reason in plain
 * language. A "not confirmed" outcome offers a retry that replays the intent.
 */
export function ClinicalRefusalBanner({
  error,
  onRetry,
  title = 'Nothing was recorded',
}: {
  error: ClinicalError;
  onRetry?: () => void;
  title?: string;
}) {
  const unconfirmed = error.kind === 'not_confirmed';
  return (
    <Alert
      severity={unconfirmed || error.kind === 'duplicate_dose' ? 'warning' : 'error'}
      icon={<ReportProblemOutlinedIcon />}
      role="alert"
      data-refusal-kind={error.kind}
      sx={{ mb: 2 }}
      action={
        unconfirmed && onRetry ? (
          <Button color="inherit" onClick={onRetry} sx={TOUCH_TARGET}>
            Retry
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{unconfirmed ? 'Not confirmed' : title}</AlertTitle>
      {error.message}
      {error.missingCheckCodes.length > 0 && (
        <Typography variant="body2" component="p" sx={{ mt: 0.5 }}>
          Checks still required: {error.missingCheckCodes.join(', ')}
        </Typography>
      )}
      <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
        {clinicalSupportReference(error.code)}
      </Typography>
    </Alert>
  );
}
