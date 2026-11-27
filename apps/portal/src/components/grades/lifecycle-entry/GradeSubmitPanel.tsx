/**
 * Submit-for-review action (FR-006, US-01.6). Readiness shown here is
 * advisory; the server decides completeness and staleness. Outcomes are
 * announced through a live region; nothing reads "published".
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import type { SubmitReadiness } from './grade-entry-model';
import type { SubmitOutcome } from './use-grade-submission';

export interface GradeSubmitPanelProps {
  readiness: SubmitReadiness;
  outcome: SubmitOutcome;
  disabled: boolean;
  onSubmit: () => void;
}

function readinessText(r: SubmitReadiness): string {
  const parts: string[] = [];
  if (r.notEntered) parts.push(`${r.notEntered} not entered`);
  if (r.notDraft) parts.push(`${r.notDraft} not in draft`);
  if (r.unsaved) parts.push(`${r.unsaved} with unsaved changes`);
  return parts.length ? `Cannot submit yet: ${parts.join(', ')}.` : 'All learners have a saved draft.';
}

export function GradeSubmitPanel({ readiness, outcome, disabled, onSubmit }: GradeSubmitPanelProps) {
  const busy = outcome.kind === 'submitting';
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Typography variant="body2" data-testid="submit-readiness">{readinessText(readiness)}</Typography>
      <Box>
        <Button
          variant="contained"
          sx={{ minHeight: 48 }}
          disabled={disabled || busy || !readiness.ready}
          onClick={onSubmit}
        >
          {outcome.kind === 'unknown' ? 'Retry submission' : busy ? 'Submitting…' : 'Submit for review'}
        </Button>
      </Box>
      <Box role="status" aria-live="polite">
        {outcome.kind === 'submitted' && (
          <Alert severity="success">
            {outcome.count} grade(s) submitted for review · pending, not published.
          </Alert>
        )}
        {outcome.kind === 'unknown' && <Alert severity="warning">{outcome.message}</Alert>}
        {outcome.kind === 'refused' && (
          <Alert severity="error" data-testid="submit-refusal">{outcome.message}</Alert>
        )}
      </Box>
    </Box>
  );
}
