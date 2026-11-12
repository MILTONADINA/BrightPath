/**
 * US-32.4 decision form. A person records one outcome with at least one reason,
 * each linked to an essential criterion of the current version, and declares
 * that they have no conflict. Nothing here proposes, ranks or pre-fills an
 * outcome; the backend still checks authority, conflicts and evidence freshness.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import MenuItem from '@mui/material/MenuItem';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';

export interface DecisionDraft {
  outcome: 'proceed' | 'decline';
  reasons: string[];
}

interface ReasonRow {
  criterion: string;
  text: string;
}

interface Props {
  open: boolean;
  criteria: string[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (draft: DecisionDraft) => void;
}

export function DecisionDialog({ open, criteria, busy, onClose, onSubmit }: Props) {
  const [outcome, setOutcome] = useState<'proceed' | 'decline' | ''>('');
  const [reasons, setReasons] = useState<ReasonRow[]>([{ criterion: '', text: '' }]);
  const [noConflict, setNoConflict] = useState(false);

  const complete = reasons.filter((row) => row.criterion && row.text.trim());
  const ready = outcome !== '' && complete.length > 0 && complete.length === reasons.length && noConflict;
  const update = (index: number, patch: Partial<ReasonRow>) =>
    setReasons((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} aria-labelledby="decision-dialog-title" fullWidth maxWidth="sm">
      <DialogTitle id="decision-dialog-title">Record decision</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Box>
          <FormLabel id="decision-outcome-label">Outcome</FormLabel>
          <RadioGroup
            aria-labelledby="decision-outcome-label"
            value={outcome}
            onChange={(event) => setOutcome(event.target.value as 'proceed' | 'decline')}
          >
            <FormControlLabel value="proceed" control={<Radio />} label="Proceed" />
            <FormControlLabel value="decline" control={<Radio />} label="Decline" />
          </RadioGroup>
        </Box>
        {reasons.map((row, index) => (
          <Box key={index} sx={{ display: 'grid', gap: 1, gridTemplateColumns: { xs: '1fr', sm: '14rem 1fr' } }}>
            <TextField
              select
              label={`Criterion for reason ${index + 1}`}
              value={row.criterion}
              onChange={(event) => update(index, { criterion: event.target.value })}
            >
              {criteria.map((criterion) => <MenuItem key={criterion} value={criterion}>{criterion}</MenuItem>)}
            </TextField>
            <TextField
              label={`Reason ${index + 1}`}
              value={row.text}
              onChange={(event) => update(index, { text: event.target.value.slice(0, 400) })}
              multiline
            />
          </Box>
        ))}
        <Box>
          <Button
            size="small"
            onClick={() => setReasons((prev) => [...prev, { criterion: '', text: '' }])}
            disabled={reasons.length >= 20}
          >
            Add reason
          </Button>
        </Box>
        <FormControlLabel
          control={<Checkbox checked={noConflict} onChange={(event) => setNoConflict(event.target.checked)} />}
          label="I declare that I have no conflict of interest with this applicant."
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!ready || busy}
          onClick={() => {
            if (!ready || outcome === '') return;
            onSubmit({ outcome, reasons: complete.map((row) => `[${row.criterion}] ${row.text.trim()}`.slice(0, 500)) });
          }}
        >
          Record decision
        </Button>
      </DialogActions>
    </Dialog>
  );
}
