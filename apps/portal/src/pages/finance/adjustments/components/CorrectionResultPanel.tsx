/**
 * Corrections step 3: the prepared correction, its linked ledger entries and
 * the approver's decision. Approving appends entries; the source settlement
 * and earlier corrections are never edited (FR-010, FR-019).
 */
import { useState, type FormEvent } from 'react';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { CorrectionDecision, CorrectionRecord, DecideCorrectionInput } from '@/lib/api/financial/finance-adjustments/types';
import { correctionStateView } from '../correction-form-helper';
import { LoadingState, StatusLabel, ValueList } from './AdjustmentsStatus';
import { TextInput } from './FormFields';
import { formatMinor, formatLedgerMoney } from './money-format-helper';

function EntriesTable({ record }: { record: CorrectionRecord }) {
  if (record.entries.length === 0) {
    return <Typography sx={{ my: 1 }}>No ledger entries yet. Entries are added only when the correction is approved.</Typography>;
  }
  return (
    <Table size="small" aria-label="Linked ledger entries">
      <caption>Ledger entries linked to this correction</caption>
      <TableHead>
        <TableRow>
          <TableCell component="th" scope="col">Account</TableCell>
          <TableCell component="th" scope="col" align="right">Amount</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {record.entries.map((entry, index) => (
          <TableRow key={`${entry.account}-${index}`}>
            <TableCell>{entry.account}</TableCell>
            <TableCell align="right">{formatMinor(entry.amount_minor, record.money)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function DecisionForm(props: {
  pending: boolean;
  online: boolean;
  onDecide: (input: DecideCorrectionInput) => void;
}) {
  const [decision, setDecision] = useState<'' | CorrectionDecision>('');
  const [note, setNote] = useState('');
  useUnsavedDraft({ decision, note }, props.pending);
  const [error, setError] = useState<string | undefined>();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!decision) {
      setError('Choose approve or refuse.');
      return;
    }
    if (note.trim().length > 500) {
      setError('Use 500 characters or fewer for the note.');
      return;
    }
    setError(undefined);
    props.onDecide({ decision, ...(note.trim() ? { note: note.trim() } : {}) });
  };
  return (
    <Box component="form" noValidate onSubmit={submit} aria-label="Approver decision" sx={{ mt: 3 }}>
      <Typography variant="h6" component="h2">Step 3: Approver decision</Typography>
      <Typography sx={{ my: 1 }}>
        The approver must be a different person from the preparer. The server refuses a decision by the same person.
      </Typography>
      <FormControl component="fieldset" error={Boolean(error)} required>
        <FormLabel component="legend">Decision</FormLabel>
        <RadioGroup
          name="correction-decision"
          value={decision}
          onChange={(event) => {
            setDecision(event.target.value as CorrectionDecision);
            setError(undefined);
          }}
        >
          <FormControlLabel value="approved" control={<Radio />} label="Approve" disabled={props.pending} />
          <FormControlLabel value="refused" control={<Radio />} label="Refuse" disabled={props.pending} />
        </RadioGroup>
      </FormControl>
      {error ? <Alert severity="error" sx={{ my: 1 }}>{error}</Alert> : null}
      <TextInput id="correction-decision-note" label="Note (optional)" value={note} onChange={setNote} multiline maxLength={500} disabled={props.pending} />
      {props.pending ? <LoadingState label="Sending the decision." /> : null}
      <Button type="submit" variant="contained" disabled={props.pending || !props.online}>
        Submit decision
      </Button>
    </Box>
  );
}

export function CorrectionResultPanel(props: {
  record: CorrectionRecord;
  pending: boolean;
  online: boolean;
  onDecide: (input: DecideCorrectionInput) => void;
}) {
  const { record } = props;
  const view = correctionStateView(record.state);
  return (
    <Box sx={{ mt: 3 }}>
      <Typography variant="h6" component="h2">Correction</Typography>
      <StatusLabel tone={view.tone} label={view.label} />
      {record.replayed ? (
        <Alert severity="info" sx={{ my: 2 }}>This was already sent earlier. You are seeing the existing correction.</Alert>
      ) : null}
      <ValueList
        items={[
          ['Correction ID', record.id],
          ['Source settlement ID', record.source_id],
          ['Earlier correction ID', record.prior_correction_id ?? 'None'],
          ['Kind', record.kind],
          ['Amount', formatLedgerMoney(record.money)],
          ['Base version', String(record.base_version)],
          ['Prepared by', record.prepared_by],
          ['Decided by', record.decided_by ?? 'Not decided yet'],
        ]}
      />
      <EntriesTable record={record} />
      {record.state === 'pending_approval' ? (
        <DecisionForm pending={props.pending} online={props.online} onDecide={props.onDecide} />
      ) : null}
    </Box>
  );
}
