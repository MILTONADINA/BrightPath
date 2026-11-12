/**
 * Feature 40 FR-010 (Edge Cases: unknown provider outcome after a timeout):
 * a check-status screen showing the ORIGINAL reference. It offers only
 * reconciliation by that reference; there is deliberately no retry, pay-again
 * or submit-again control, whatever the reconcile answer is. Starting a new
 * effect is a separate journey the user chooses elsewhere.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useCallback, useId, useRef, useState } from 'react';
import { UX_COPY } from '@/lib/ux/ux-copy';
import type { UxReconcileResult } from '@/lib/ux/ux-effect-confirmation';
import { StatusChip } from './StatusChip';

export interface OutcomeUnknownStatusProps {
  /** The original reference of the submitted effect (intent id or provider ref). */
  reference: string;
  /** Reconcile by the original reference through the backend. */
  onCheckStatus: (reference: string) => Promise<UxReconcileResult>;
  /** Heading level inside the host page (the page keeps its single h1). */
  headingLevel?: 'h1' | 'h2' | 'h3';
  /** Called once the backend confirms the effect, so the host can move on. */
  onConfirmed?: () => void;
}

type CheckState = 'idle' | 'checking' | UxReconcileResult | 'CHECK_FAILED';

const RESULT_COPY: Record<UxReconcileResult | 'CHECK_FAILED', { tone: 'success' | 'info' | 'warning' | 'error'; text: string }> = {
  CONFIRMED: { tone: 'success', text: UX_COPY.outcomeUnknown.confirmed },
  NOT_APPLIED: { tone: 'info', text: UX_COPY.outcomeUnknown.notApplied },
  STILL_UNKNOWN: { tone: 'warning', text: UX_COPY.outcomeUnknown.stillUnknown },
  CHECK_FAILED: { tone: 'error', text: UX_COPY.outcomeUnknown.checkFailed },
};

export function OutcomeUnknownStatus({ reference, onCheckStatus, headingLevel = 'h2', onConfirmed }: OutcomeUnknownStatusProps) {
  const headingId = useId();
  const [state, setState] = useState<CheckState>('idle');
  const inFlight = useRef(false);

  const check = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setState('checking');
    try {
      const result = await onCheckStatus(reference);
      setState(result);
      if (result === 'CONFIRMED') onConfirmed?.();
    } catch {
      setState('CHECK_FAILED');
    } finally {
      inFlight.current = false;
    }
  }, [onCheckStatus, onConfirmed, reference]);

  const result = state === 'idle' || state === 'checking' ? null : RESULT_COPY[state];

  return (
    <Paper
      component="section"
      aria-labelledby={headingId}
      data-ux-outcome="unknown"
      variant="outlined"
      sx={{ p: { xs: 2, sm: 3 }, display: 'flex', flexDirection: 'column', gap: 2 }}
    >
      <Typography id={headingId} variant="h5" component={headingLevel}>
        {UX_COPY.outcomeUnknown.heading}
      </Typography>
      <Alert severity="warning" icon={false} sx={{ alignItems: 'center' }}>
        <StatusChip tone="warning" label="Not confirmed" sx={{ mr: 1 }} />
        {UX_COPY.outcomeUnknown.body}
      </Alert>
      <Box>
        <Typography component="p" variant="body2" sx={{ fontWeight: 600 }}>
          {UX_COPY.outcomeUnknown.referenceLabel}
        </Typography>
        {/* dir="ltr" isolates the identifier in RTL pages without invisible characters, so it stays copyable. */}
        <Box
          component="code"
          data-ux-reference
          dir="ltr"
          sx={{ display: 'inline-block', fontSize: '1rem', userSelect: 'all', wordBreak: 'break-all', py: 0.5 }}
        >
          {reference}
        </Box>
      </Box>
      <Box>
        <Button
          variant="contained"
          onClick={() => void check()}
          disabled={state === 'checking'}
          sx={{ minHeight: 48, minWidth: 48 }}
        >
          {state === 'checking' ? UX_COPY.outcomeUnknown.checking : UX_COPY.outcomeUnknown.checkStatus}
        </Button>
      </Box>
      <Box role="status" aria-live="polite" aria-atomic="true" sx={{ minHeight: 32 }}>
        {result ? <StatusChip tone={result.tone} label={result.text} /> : null}
      </Box>
    </Paper>
  );
}

export default OutcomeUnknownStatus;
