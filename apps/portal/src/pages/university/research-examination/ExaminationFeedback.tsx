import type { ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Typography from '@mui/material/Typography';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import BlockIcon from '@mui/icons-material/Block';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import SettingsSuggestIcon from '@mui/icons-material/SettingsSuggest';
import type { ExaminationFailure } from './examination-errors';

export type ExaminationTone = 'complete' | 'pending' | 'blocked' | 'attention' | 'not_configured';

const TONE: Record<ExaminationTone, { color: 'success' | 'warning' | 'default' | 'error' | 'info'; icon: JSX.Element }> = {
  complete: { color: 'success', icon: <CheckCircleOutlineIcon /> },
  pending: { color: 'warning', icon: <HourglassEmptyIcon /> },
  blocked: { color: 'default', icon: <BlockIcon /> },
  attention: { color: 'error', icon: <ErrorOutlineIcon /> },
  not_configured: { color: 'info', icon: <SettingsSuggestIcon /> },
};

/** Status chip: the label text and icon carry the state, never the colour alone. */
export function ExaminationStatusChip({ tone, label }: { tone: ExaminationTone; label: string }) {
  const style = TONE[tone];
  return (
    <Chip
      size="small"
      variant="outlined"
      color={style.color}
      icon={style.icon}
      label={label}
      aria-label={`Status: ${label}`}
      sx={{ fontWeight: 500, maxWidth: '100%' }}
    />
  );
}

/** The portal is online-only (LB-18): submit is disabled while offline. */
export function ExaminationOfflineBanner({ online }: { online: boolean }) {
  if (online) return null;
  return (
    <Alert severity="warning" role="status" sx={{ mb: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      Examination records need a connection. Submitting is disabled until you are back online; nothing is queued.
    </Alert>
  );
}

const TITLE: Record<ExaminationFailure['kind'], string> = {
  denied: 'You do not have authority for this action',
  not_configured: 'Pending: programme rule not configured',
  refused: 'This was not recorded',
  not_found: 'Not found',
  indeterminate: 'Not confirmed',
  error: 'Something went wrong',
};

const SEVERITY: Record<ExaminationFailure['kind'], 'error' | 'warning' | 'info'> = {
  denied: 'error',
  not_configured: 'info',
  refused: 'warning',
  not_found: 'warning',
  indeterminate: 'warning',
  error: 'error',
};

export function ExaminationFailureAlert({
  failure,
  onRetry,
  retryDisabled,
}: {
  failure: ExaminationFailure | null;
  onRetry?: () => void;
  retryDisabled?: boolean;
}) {
  if (!failure) return null;
  return (
    <Alert
      severity={SEVERITY[failure.kind]}
      role="alert"
      sx={{ mt: 2 }}
      action={
        failure.kind === 'indeterminate' && onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry} disabled={retryDisabled}>
            Retry the same request
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{TITLE[failure.kind]}</AlertTitle>
      <Typography variant="body2">{failure.message}</Typography>
      {failure.kind === 'denied' && failure.missingAuthority && (
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          Required decision: {failure.missingAuthority}
        </Typography>
      )}
      {failure.code && (
        <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
          Code: {failure.code}
        </Typography>
      )}
      {failure.correlationId && (
        <Typography variant="caption" component="p">
          Reference for support: {failure.correlationId}
        </Typography>
      )}
    </Alert>
  );
}

/** Pending because a separate authority or rule is missing (FR-002 pattern). */
export function ExaminationPendingAuthority({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Alert severity="info" icon={<HourglassEmptyIcon />} sx={{ mt: 2 }}>
      <AlertTitle>{title}</AlertTitle>
      {children}
    </Alert>
  );
}
