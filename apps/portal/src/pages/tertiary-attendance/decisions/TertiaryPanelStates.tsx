/**
 * Shared loading / empty / error / denied / disabled states for every
 * Feature 86 staff panel. Status is always text plus icon (WCAG 2.2 AA).
 * The denied state never says whether the record exists.
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import InboxOutlined from '@mui/icons-material/InboxOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import {
  classifyTertiaryError,
  type TertiaryClassifiedError,
  type TertiaryErrorKind,
} from '@/lib/api/tertiary-attendance-decisions-api';

export const NOT_ENABLED_TEXT = 'This feature is not enabled for your institution.';
export const DENIED_TEXT = 'This record is not available to you.';
export const EMPTY_TEXT = 'No decisions yet';

export function PanelSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Box role="status" aria-live="polite" aria-label={`Loading ${label}`} data-testid="panel-skeleton">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} variant="rectangular" height={32} sx={{ mb: 1, borderRadius: 1 }} />
      ))}
    </Box>
  );
}

export function PanelEmpty({ text = EMPTY_TEXT, hint }: { text?: string; hint?: string }) {
  return (
    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 3 }} role="status">
      <InboxOutlined color="action" aria-hidden />
      <Box>
        <Typography variant="body1">{text}</Typography>
        {hint && (
          <Typography variant="body2" color="text.secondary">
            {hint}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

const KIND_TEXT: Partial<Record<TertiaryErrorKind, string>> = {
  stale: 'This information changed since you loaded it. Reload to see the current version.',
  policy_missing: 'No approved rule applies here, so no decision can be recorded.',
  pending_evidence: 'Attendance evidence is still pending, so no decision can be recorded yet.',
  state_conflict: 'This change conflicts with the current state of the record.',
  separation_of_duties: 'You cannot approve a request you made or decided yourself.',
  exception_expired: 'This exception has expired.',
  idempotency_conflict: 'This submission was already used for different details. Start a new submission.',
  validation: 'Some details are missing or invalid. Check the form and try again.',
  rate_limited: 'Too many requests. Wait a minute and try again.',
  network: 'You appear to be offline. This screen needs a connection.',
  unknown: 'Something went wrong.',
};

export function tertiaryErrorText(kind: TertiaryErrorKind): string {
  if (kind === 'disabled') return NOT_ENABLED_TEXT;
  if (kind === 'denied') return DENIED_TEXT;
  return KIND_TEXT[kind] ?? KIND_TEXT.unknown!;
}

interface PanelErrorProps {
  error: unknown;
  onRetry?: () => void;
}

/** Renders any feature-86 failure by its classified code. */
export function PanelError({ error, onRetry }: PanelErrorProps) {
  const classified: TertiaryClassifiedError = classifyTertiaryError(error);
  if (classified.kind === 'disabled') {
    return (
      <Alert severity="info" icon={<BlockOutlined />} data-testid="panel-disabled">
        <AlertTitle>Not enabled</AlertTitle>
        {NOT_ENABLED_TEXT}
      </Alert>
    );
  }
  if (classified.kind === 'denied') {
    return (
      <Alert severity="warning" icon={<LockOutlined />} data-testid="panel-denied">
        <AlertTitle>Not available</AlertTitle>
        {DENIED_TEXT}
      </Alert>
    );
  }
  return (
    <Alert
      severity="error"
      icon={<ErrorOutline />}
      data-testid="panel-error"
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            {classified.kind === 'stale' ? 'Reload' : 'Try again'}
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{classified.kind === 'stale' ? 'Out of date' : 'Could not complete'}</AlertTitle>
      {tertiaryErrorText(classified.kind)}
      {classified.code && (
        <Typography variant="caption" component="div" sx={{ mt: 0.5 }}>
          Error code: {classified.code}
        </Typography>
      )}
      {classified.correlationId && (
        <Typography variant="caption" component="div">
          Reference: {classified.correlationId}
        </Typography>
      )}
    </Alert>
  );
}
