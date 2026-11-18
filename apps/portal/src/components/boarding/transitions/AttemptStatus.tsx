/**
 * Live-region outcome of one boarding mutation attempt (FR-012). A lost or
 * unconfirmed response shows "not confirmed" with a same-intent retry; a
 * definitive refusal shows registered copy plus the code as a support
 * reference; a recipient refusal shows the human safety procedure and never
 * offers a way around it.
 */

import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { AttemptOutcome } from './useIntentAttempt';
import { BOARDING_COPY, SAFETY_PROCEDURE_CODES, refusalCopy } from './messages';

interface AttemptStatusProps {
  outcome: AttemptOutcome | null;
  successText: string;
  /** Re-send the same attempt (same intent, same payload). */
  onRetry?: () => void;
  /** Discard the attempt so the next submit starts a fresh one. */
  onStartAgain?: () => void;
  retrying?: boolean;
  /** Hide the support reference (restricted screens). */
  hideReference?: boolean;
}

function Reference({ code, hidden }: { code: string | null; hidden?: boolean }) {
  if (!code || hidden) return null;
  return (
    <Typography variant="caption" component="p" sx={{ mt: 0.5 }}>
      Support reference: {code}
    </Typography>
  );
}

export function AttemptStatus({
  outcome,
  successText,
  onRetry,
  onStartAgain,
  retrying,
  hideReference,
}: AttemptStatusProps) {
  return (
    <Box aria-live="polite" sx={{ mt: 2 }} data-testid="attempt-status">
      {outcome && <AttemptBody {...{ outcome, successText, onRetry, onStartAgain, retrying, hideReference }} />}
    </Box>
  );
}

function AttemptBody({
  outcome,
  successText,
  onRetry,
  onStartAgain,
  retrying,
  hideReference,
}: AttemptStatusProps & { outcome: AttemptOutcome }) {
  if (outcome.kind === 'success') {
    return <Alert severity="success">{successText}</Alert>;
  }
  if (outcome.kind === 'not_confirmed') {
    return (
      <Alert
        severity="warning"
        role="alert"
        data-testid="attempt-not-confirmed"
        action={
          onRetry && (
            <Button color="inherit" size="small" onClick={onRetry} disabled={retrying} sx={{ minHeight: 48 }}>
              Retry
            </Button>
          )
        }
      >
        <AlertTitle>Not confirmed</AlertTitle>
        {BOARDING_COPY.notConfirmed}
      </Alert>
    );
  }
  if (outcome.kind === 'indeterminate') {
    return (
      <Alert
        severity="warning"
        role="alert"
        data-testid="attempt-indeterminate"
        action={
          onStartAgain && (
            <Button color="inherit" size="small" onClick={onStartAgain} sx={{ minHeight: 48 }}>
              Start again
            </Button>
          )
        }
      >
        <AlertTitle>Not confirmed</AlertTitle>
        {BOARDING_COPY.indeterminate}
        <Reference code={outcome.code} hidden={hideReference} />
      </Alert>
    );
  }
  if (outcome.kind === 'denied') {
    return (
      <Alert severity="info" role="alert" data-testid="attempt-denied">
        {BOARDING_COPY.denied}
      </Alert>
    );
  }
  if (outcome.kind === 'unavailable') {
    return (
      <Alert severity="info" role="alert">
        {BOARDING_COPY.unavailable}
      </Alert>
    );
  }
  if (outcome.code && SAFETY_PROCEDURE_CODES.has(outcome.code)) {
    return (
      <Alert severity="error" role="alert" data-testid="attempt-safety-procedure">
        <AlertTitle>Do not release the learner</AlertTitle>
        {BOARDING_COPY.handoverRefused}
        <Reference code={outcome.code} hidden={hideReference} />
      </Alert>
    );
  }
  return (
    <Alert severity="error" role="alert" data-testid="attempt-refused">
      {refusalCopy(outcome.code)}
      <Reference code={outcome.code} hidden={hideReference} />
    </Alert>
  );
}
