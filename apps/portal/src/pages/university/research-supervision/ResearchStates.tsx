/**
 * Shared states for the Supervision view (feature 77 Screen Requirements):
 * loading skeleton, empty, error with correlation id, denied (names the missing
 * decision), pending authority and offline banner. Every state carries text and
 * an icon, never colour alone (WCAG 2.2 AA).
 */
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  pendingAuthoritySentence,
  researchErrorSentence,
  type ResearchApiError,
} from './research-error.helper';

export function ResearchLoadingSkeleton({ rows = 3, label }: { rows?: number; label: string }) {
  return (
    <Stack spacing={1} role="status" aria-live="polite" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} variant="rounded" height={48} />
      ))}
      <Box component="span" sx={visuallyHidden}>
        {label}
      </Box>
    </Stack>
  );
}

export function ResearchEmptyState({ title, body }: { title: string; body?: string }) {
  return (
    <Box sx={{ py: 4, textAlign: 'center' }} role="status">
      <Typography variant="subtitle1" component="p">
        {title}
      </Typography>
      {body ? (
        <Typography variant="body2" color="text.secondary">
          {body}
        </Typography>
      ) : null}
    </Box>
  );
}

export function ResearchOfflineBanner() {
  return (
    <Alert severity="warning" role="status" sx={{ mb: 2 }}>
      <AlertTitle>You are offline</AlertTitle>
      Supervision decisions need a connection. Submitting is turned off until you are back online; nothing is queued.
    </Alert>
  );
}

export function ResearchDeniedNotice({ error }: { error: ResearchApiError }) {
  const decision = error.pendingDecision;
  return (
    <Alert severity="error" role="alert" sx={{ mb: 2 }}>
      <AlertTitle>Access denied</AlertTitle>
      {decision
        ? `You cannot do this yet. Missing decision: ${decision}.`
        : 'You do not hold the authority this action needs.'}
      <CorrelationLine id={error.correlationId} />
    </Alert>
  );
}

export function ResearchPendingAuthority({ error }: { error: ResearchApiError }) {
  const sentence = pendingAuthoritySentence(error);
  if (!sentence) return null;
  return (
    <Alert severity="info" role="status" sx={{ mb: 2 }}>
      <AlertTitle>Pending</AlertTitle>
      {sentence}
    </Alert>
  );
}

export function ResearchErrorAlert({
  error,
  onRetry,
  title = 'Could not complete the request',
}: {
  error: ResearchApiError;
  onRetry?: () => void;
  title?: string;
}) {
  if (error.kind === 'denied') return <ResearchDeniedNotice error={error} />;
  const severity = error.kind === 'refused' ? 'warning' : 'error';
  return (
    <Alert
      severity={severity}
      role="alert"
      sx={{ mb: 2 }}
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            Retry
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{error.kind === 'refused' ? 'Refused' : title}</AlertTitle>
      {researchErrorSentence(error)}
      {error.kind === 'refused' && error.pendingDecision ? (
        <Typography variant="body2" component="p" sx={{ mt: 1 }}>
          {pendingAuthoritySentence(error)}
        </Typography>
      ) : null}
      {error.continuityRequired ? (
        <Typography variant="body2" component="p" sx={{ mt: 1 }}>
          Continuity of supervision must be arranged and reviewed before a change takes effect.
        </Typography>
      ) : null}
      {error.currentVersion !== null ? (
        <Typography variant="body2" component="p" sx={{ mt: 1 }}>
          The current proposal version is {error.currentVersion}.
        </Typography>
      ) : null}
      <CorrelationLine id={error.correlationId} />
    </Alert>
  );
}

function CorrelationLine({ id }: { id: string | null }) {
  if (!id) return null;
  return (
    <Typography variant="caption" component="p" sx={{ mt: 1, fontFamily: 'monospace' }}>
      Correlation id: {id}
    </Typography>
  );
}

const visuallyHidden = {
  border: 0,
  clip: 'rect(0 0 0 0)',
  height: 1,
  margin: -1,
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  whiteSpace: 'nowrap',
  width: 1,
} as const;
