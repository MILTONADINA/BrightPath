/**
 * FR-028: appeals against a standing decision. Staff record that an appeal was lodged
 * (a late appeal needs a recorded exception reason) and a reviewer who neither decided
 * nor filed it records the reasoned, immutable outcome. Learner/guardian self-filing is
 * not offered here (LB-08, P3). MUI Dialog traps and restores focus.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { AppealOutcome, StandingAppealRecord, StandingDecision } from '@/lib/api/academic-decisions';
import { useDecideStandingAppeal, useFileStandingAppeal, useIntentId } from '@/hooks/useAcademicDecisions';
import { DecisionErrorNotice } from './decision-states';
import { appealWindow, formatDateTime } from './standing-labels';

interface FileProps {
  open: boolean;
  decision: StandingDecision;
  online: boolean;
  onClose: () => void;
  onFiled: (appeal: StandingAppealRecord) => void;
}

export function FileAppealDialog({ open, decision, online, onClose, onFiled }: FileProps) {
  const [exception, setException] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  const [intentId, renewIntent] = useIntentId();
  const mutation = useFileStandingAppeal();
  const late = appealWindow(decision) === 'closed';

  const close = () => {
    setException('');
    setValidation(null);
    mutation.reset();
    renewIntent();
    onClose();
  };

  const submit = () => {
    const problem = late && !exception.trim()
      ? 'The appeal deadline has passed. Record the exception reason to accept a late appeal.'
      : null;
    setValidation(problem);
    if (problem || !online) return;
    mutation.mutate(
      { decisionId: decision.id, deadlineExceptionReason: late ? exception.trim() : undefined, intentId },
      { onSuccess: (row) => { onFiled(row); close(); } },
    );
  };

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : close} fullWidth maxWidth="sm"
      aria-labelledby="file-appeal-title">
      <DialogTitle id="file-appeal-title">Record appeal lodged</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
          <Typography variant="body2">
            Appeal deadline: {formatDateTime(decision.appeal_deadline)} ({late ? 'passed' : 'open'})
          </Typography>
          {late && (
            <TextField required multiline minRows={2} label="Deadline exception reason" value={exception}
              onChange={(e) => setException(e.target.value)} inputProps={{ maxLength: 2000 }} />
          )}
          {validation && <Typography role="alert" color="error" variant="body2">{validation}</Typography>}
          {!online && <Typography role="alert" color="warning.main" variant="body2">You are offline. Appeals are recorded only online.</Typography>}
          {mutation.error && <DecisionErrorNotice error={mutation.error} onRetry={submit} />}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={mutation.isPending || !online}>
          {mutation.isPending ? 'Recording…' : 'Record appeal'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface OutcomeProps {
  open: boolean;
  appeal: StandingAppealRecord;
  online: boolean;
  onClose: () => void;
  onDecided: (outcome: StandingAppealRecord) => void;
}

export function AppealOutcomeDialog({ open, appeal, online, onClose, onDecided }: OutcomeProps) {
  const [outcome, setOutcome] = useState<AppealOutcome | ''>('');
  const [reason, setReason] = useState('');
  const [validation, setValidation] = useState<string | null>(null);
  const [intentId, renewIntent] = useIntentId();
  const mutation = useDecideStandingAppeal();

  const close = () => {
    setOutcome('');
    setReason('');
    setValidation(null);
    mutation.reset();
    renewIntent();
    onClose();
  };

  const submit = () => {
    const problem = !outcome ? 'Choose the outcome.' : !reason.trim() ? 'Give the reason for the outcome.' : null;
    setValidation(problem);
    if (problem || !online || !outcome) return;
    mutation.mutate(
      { appealId: appeal.id, outcome, reason: reason.trim(), intentId },
      { onSuccess: (row) => { onDecided(row); close(); } },
    );
  };

  return (
    <Dialog open={open} onClose={mutation.isPending ? undefined : close} fullWidth maxWidth="sm"
      aria-labelledby="appeal-outcome-title">
      <DialogTitle id="appeal-outcome-title">Record appeal outcome</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gap: 2, pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            The outcome is final once recorded. It must be recorded by a reviewer who neither
            made the decision nor lodged the appeal.
          </Typography>
          <RadioGroup aria-label="Appeal outcome" value={outcome}
            onChange={(e) => setOutcome(e.target.value as AppealOutcome)}>
            <FormControlLabel value="upheld" control={<Radio />} label="Upheld (decision stands)" />
            <FormControlLabel value="overturned" control={<Radio />} label="Overturned" />
          </RadioGroup>
          <TextField required multiline minRows={3} label="Outcome reason" value={reason}
            onChange={(e) => setReason(e.target.value)} inputProps={{ maxLength: 2000 }} />
          {validation && <Typography role="alert" color="error" variant="body2">{validation}</Typography>}
          {!online && <Typography role="alert" color="warning.main" variant="body2">You are offline. Outcomes are recorded only online.</Typography>}
          {mutation.error && <DecisionErrorNotice error={mutation.error} onRetry={submit} />}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={mutation.isPending || !online}>
          {mutation.isPending ? 'Recording…' : 'Record outcome'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
