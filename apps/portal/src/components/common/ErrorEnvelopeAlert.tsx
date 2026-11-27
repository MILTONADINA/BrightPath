/**
 * Feature 25 (BP-ERROR-CONTRACT-001; US-25.1, FR-001, FR-003, FR-005) - the
 * portal alert for a registry-stamped error envelope (spec "Screen
 * Requirements > Portal": MUI Alert with a code-specific action, a support
 * reference the user can copy, WCAG 2.2 AA).
 *
 * - The action comes from the server-stamped `client_transition`; there is no
 *   code table here (FR-001). A transition renders its action button only
 *   when the caller supplies a handler for it, so no button is a dead end.
 * - Only safe transition copy is shown; the server `message`, details and
 *   status never reach the screen (FR-003).
 * - Indeterminate outcomes (check_result, provider_wait_and_check_status)
 *   offer a status check, never a "try again" of the effect (FR-008/FR-009).
 * - The caller keeps the form mounted, so entered values are preserved.
 *
 * Usage:
 *   const [failure, setFailure] = useState<ApiError | null>(null);
 *   ...catch (e) { setFailure(wrapError(e, 'saving class')); }
 *   <ErrorEnvelopeAlert
 *     error={failure}
 *     actions={{ retry_later: submit, sign_in_again: openSignIn }}
 *   />
 */
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { ErrorClientTransition, ErrorOutcome } from '@brightpath/shared/api';
import { isApiError, type ApiError } from '@/lib/errors/ApiError';
import { copyForOutcome } from '@/lib/errors/error-envelope-mapping';

export type ErrorEnvelopeActions = Partial<
  Record<ErrorClientTransition, (outcome: ErrorOutcome) => void>
>;

export interface ErrorEnvelopeAlertProps {
  /** A decoded outcome, an ApiError carrying one, or null to render nothing. */
  error: ErrorOutcome | ApiError | null | undefined;
  /** Handlers per client transition; a missing handler hides that action. */
  actions?: ErrorEnvelopeActions;
  /** Move keyboard focus to the alert when it appears (e.g. after submit). */
  autoFocus?: boolean;
}

type CopyState = 'idle' | 'copied' | 'failed';

function outcomeOf(error: ErrorEnvelopeAlertProps['error']): ErrorOutcome | null {
  if (!error) return null;
  if (isApiError(error)) return error.envelope;
  return error;
}

function retryAfterSeconds(outcome: ErrorOutcome): number | null {
  const value = outcome.details.retry_after;
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.ceil(value)
    : null;
}

export function ErrorEnvelopeAlert({ error, actions, autoFocus = false }: ErrorEnvelopeAlertProps) {
  const outcome = outcomeOf(error);
  const [copyState, setCopyState] = useState<CopyState>('idle');
  const alertRef = useRef<HTMLDivElement>(null);
  const referenceId = useId();
  const correlationId = outcome?.correlationId ?? null;

  useEffect(() => {
    setCopyState('idle');
  }, [correlationId]);

  useEffect(() => {
    if (autoFocus && outcome) alertRef.current?.focus();
  }, [autoFocus, outcome]);

  const copyReference = useCallback(async () => {
    if (!correlationId) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(correlationId);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  }, [correlationId]);

  if (!outcome) return null;

  const copy = copyForOutcome(outcome);
  const handler = actions?.[outcome.transition];
  const wait = outcome.transition === 'retry_later' ? retryAfterSeconds(outcome) : null;

  return (
    <Alert
      ref={alertRef}
      severity={copy.severity}
      role="alert"
      tabIndex={-1}
      data-transition={outcome.transition}
      sx={{ my: 2, alignItems: 'flex-start', '&:focus-visible': { outline: '3px solid currentColor', outlineOffset: 2 } }}
      action={
        handler && copy.actionLabel ? (
          <Button
            color="inherit"
            variant="outlined"
            size="medium"
            onClick={() => handler(outcome)}
            sx={{ minHeight: 44, minWidth: 44, whiteSpace: 'nowrap' }}
          >
            {copy.actionLabel}
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{copy.title}</AlertTitle>
      <Typography variant="body2">
        {copy.body}
        {wait !== null ? ` You can try again in about ${wait} seconds.` : ''}
      </Typography>
      {correlationId ? (
        <Box
          sx={{ mt: 1.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.5 }}
        >
          <Typography variant="body2" id={referenceId}>
            Support reference:{' '}
            <Box component="code" sx={{ fontFamily: 'monospace', userSelect: 'all', overflowWrap: 'anywhere' }}>
              {correlationId}
            </Box>
          </Typography>
          <Button
            color="inherit"
            size="small"
            onClick={() => { void copyReference(); }}
            aria-describedby={referenceId}
            sx={{ minHeight: 44, minWidth: 44, textDecoration: 'underline' }}
          >
            Copy reference
          </Button>
          <Typography
            variant="body2"
            role="status"
            aria-live="polite"
            sx={{ flexBasis: '100%', minHeight: '1.5em' }}
          >
            {copyState === 'copied' ? 'Reference copied.' : null}
            {copyState === 'failed' ? 'Could not copy. Select the reference above to copy it.' : null}
          </Typography>
        </Box>
      ) : null}
    </Alert>
  );
}

export default ErrorEnvelopeAlert;
