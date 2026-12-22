/**
 * Approvals step 3: approve or refuse one correction prepared by someone
 * else. Approve is turned off, with the reason in text, when the base is
 * stale or the amount is more than the value remaining; refusing is always
 * possible. The server decides in every case (FR-019).
 */
import { useState, type FormEvent } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import type { CorrectionDecision, DecideCorrectionInput } from '@/lib/api/financial/finance-adjustments/types';
import { LoadingState } from '../AdjustmentsStatus';
import { TextInput } from '../FormFields';

export function ApprovalDecisionForm(props: {
  approveBlockedReason: string | null;
  pending: boolean;
  online: boolean;
  retry: boolean;
  onDecide: (input: DecideCorrectionInput) => void;
}) {
  const [decision, setDecision] = useState<'' | CorrectionDecision>('');
  const [note, setNote] = useState('');
  useUnsavedDraft({ decision, note }, props.pending);
  const [error, setError] = useState<string | undefined>();
  const blocked = props.approveBlockedReason;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!decision) return setError('Choose approve or refuse.');
    if (decision === 'approved' && blocked) return setError(blocked);
    if (note.trim().length > 500) return setError('Use 500 characters or fewer for the note.');
    setError(undefined);
    props.onDecide({ decision, ...(note.trim() ? { note: note.trim() } : {}) });
  };

  return (
    <Box component="form" noValidate onSubmit={submit} aria-labelledby="approval-decision-title" sx={{ mt: 3 }}>
      <Typography id="approval-decision-title" variant="h6" component="h3">
        Your decision
      </Typography>
      <Typography sx={{ my: 1 }}>
        Approving adds linked ledger entries. The source payment and earlier corrections are never changed.
      </Typography>
      <FormControl component="fieldset" error={Boolean(error)} required>
        <FormLabel component="legend">Decision</FormLabel>
        <RadioGroup
          name="approval-decision"
          value={decision}
          onChange={(event) => {
            setDecision(event.target.value as CorrectionDecision);
            setError(undefined);
          }}
        >
          <FormControlLabel
            value="approved"
            control={<Radio />}
            label="Approve"
            disabled={props.pending || Boolean(blocked)}
          />
          <FormControlLabel value="refused" control={<Radio />} label="Refuse" disabled={props.pending} />
        </RadioGroup>
        {blocked ? <FormHelperText>{`Approve is not possible: ${blocked}`}</FormHelperText> : null}
      </FormControl>
      {error ? (
        <Alert severity="error" sx={{ my: 1 }}>
          {error}
        </Alert>
      ) : null}
      <TextInput
        id="approval-decision-note"
        label="Note (optional)"
        value={note}
        onChange={setNote}
        multiline
        maxLength={500}
        disabled={props.pending}
      />
      {props.pending ? <LoadingState label="Sending the decision." /> : null}
      <Button type="submit" variant="contained" disabled={props.pending || !props.online} sx={{ minHeight: 48 }}>
        {props.retry ? 'Send the same decision again' : 'Submit decision'}
      </Button>
    </Box>
  );
}
