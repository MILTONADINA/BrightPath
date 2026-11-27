/**
 * FR-021 / US-90.11: ask the backend to evaluate an award projection for one learner and
 * award under the latest versioned award rule. The server decides recognised vs withheld
 * from the award decision and consent; no GPA is read and the client decides nothing.
 * MUI Dialog traps focus and restores it to the trigger on close.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { AwardProjection } from '@/lib/api/academic-decisions';
import { useDeriveAwardProjection, useIntentId } from '@/hooks/useAcademicDecisions';
import { DecisionErrorNotice } from '@/pages/tertiary/standing/decision-states';

interface Props {
  open: boolean;
  studentId: string;
  online: boolean;
  onClose: () => void;
  onEvaluated: (row: AwardProjection) => void;
}

export function EvaluateProjectionDialog({ open, studentId, online, onClose, onEvaluated }: Props) {
  const [awardCode, setAwardCode] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  const [intentId, renewIntent] = useIntentId();
  const mutation = useDeriveAwardProjection();

  const close = () => {
    setAwardCode('');
    setValidation(null);
    mutation.reset();
    renewIntent();
    onClose();
  };

  const submit = () => {
    const problem = awardCode.trim() ? null : 'Enter the award code.';
    setValidation(problem);
    if (problem || !online) return;
    mutation.mutate(
      { studentId, awardCode: awardCode.trim(), intentId },
      { onSuccess: (row) => { onEvaluated(row); close(); } },
    );
  };

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : close} fullWidth maxWidth="sm"
      aria-labelledby="evaluate-projection-title">
      <DialogTitle id="evaluate-projection-title">Evaluate award projection</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            The projection is recognised only when a versioned award rule exists, the award
            decision is approved and the learner has granted consent. Otherwise it is
            recorded as withheld with its reason. A GPA never triggers recognition.
          </Typography>
          <TextField required label="Award code" value={awardCode}
            onChange={(e) => setAwardCode(e.target.value)} inputProps={{ maxLength: 100 }} />
          {validation && <Typography role="alert" color="error" variant="body2">{validation}</Typography>}
          {!online && <Typography role="alert" color="warning.main" variant="body2">You are offline. Projections are evaluated only online.</Typography>}
          {mutation.error && <DecisionErrorNotice error={mutation.error} onRetry={submit} />}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={mutation.isPending || !online}>
          {mutation.isPending ? 'Evaluating…' : 'Evaluate'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
