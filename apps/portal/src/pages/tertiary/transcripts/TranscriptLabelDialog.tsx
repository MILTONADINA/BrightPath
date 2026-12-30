/**
 * FR-014 / US-90.8: record the independent scope and authenticity labels with the exact
 * as-of boundary and every pending, appealed or deliberately omitted result. Final needs
 * the issuer completeness rule; official needs a signed issuance, so it is not offered
 * here (the server refuses an official label without an issuance reference).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import DeleteIcon from '@mui/icons-material/Delete';
import type {
  TranscriptLabelRecord,
  TranscriptResultState,
  TranscriptScope,
} from '@/lib/api/transcript-issuance';
import { useIntentId, useRecordTranscriptLabels } from '@/hooks/useTranscriptIssuance';
import { classifyTranscriptSaveError } from './transcript-errors';
import { TranscriptStateAlert } from './TranscriptQueueStates';

interface Props {
  open: boolean;
  requestId: string;
  disabled: boolean;
  onClose: () => void;
  onRecorded: (record: TranscriptLabelRecord) => void;
}

interface ResultRow {
  course_code: string;
  state: TranscriptResultState;
}

const STATES: { value: TranscriptResultState; label: string }[] = [
  { value: 'released', label: 'Released' },
  { value: 'pending', label: 'Pending' },
  { value: 'appealed', label: 'Under appeal' },
  { value: 'omitted', label: 'Deliberately omitted' },
];

export function TranscriptLabelDialog({ open, requestId, disabled, onClose, onRecorded }: Props) {
  const [scope, setScope] = useState<TranscriptScope | null>(null);
  const [asOf, setAsOf] = useState('');
  const [complete, setComplete] = useState(false);
  const [rows, setRows] = useState<ResultRow[]>([]);
  const mutation = useRecordTranscriptLabels(requestId);
  const { intentFor, rotate } = useIntentId();

  const finalBlocked = scope === 'final' && !complete;
  const asOfMissing = scope === 'interim' && asOf === '';
  const rowsValid = rows.every((row) => row.course_code.trim() !== '');
  const ready = scope !== null && !finalBlocked && !asOfMissing && rowsValid && !disabled;

  const updateRow = (index: number, patch: Partial<ResultRow>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const submit = () => {
    if (!ready || scope === null) return;
    const body = {
      scope,
      authenticity: 'unofficial' as const,
      as_of: scope === 'interim' ? new Date(asOf).toISOString() : null,
      completeness_rule_satisfied: complete,
      results: rows.map((row) => ({ course_code: row.course_code.trim(), state: row.state })),
    };
    const intent_id = intentFor(JSON.stringify(body));
    mutation.mutate(
      { ...body, intent_id },
      {
        onSuccess: (record) => {
          rotate();
          onRecorded(record);
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="transcript-label-title">
      <DialogTitle id="transcript-label-title">Label transcript</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <ToggleButtonGroup
            exclusive
            value={scope}
            onChange={(_, value: TranscriptScope | null) => setScope(value)}
            aria-label="Transcript scope"
          >
            <ToggleButton value="interim">Interim</ToggleButton>
            <ToggleButton value="final">Final</ToggleButton>
          </ToggleButtonGroup>
          <Alert severity="info">
            Authenticity: Unofficial. An official transcript exists only through a signed issuance.
          </Alert>
          {scope === 'interim' && (
            <TextField
              type="datetime-local"
              label="As-of boundary"
              value={asOf}
              onChange={(e) => setAsOf(e.target.value)}
              InputLabelProps={{ shrink: true }}
              required
              helperText="An interim transcript must state the exact as-of boundary."
            />
          )}
          <FormControlLabel
            control={<Checkbox checked={complete} onChange={(e) => setComplete(e.target.checked)} />}
            label="The issuer completeness rule is satisfied"
          />
          {finalBlocked && (
            <Alert severity="warning">A final transcript needs the issuer completeness rule to be satisfied.</Alert>
          )}
          {rows.map((row, index) => (
            <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <TextField
                label="Course code"
                value={row.course_code}
                onChange={(e) => updateRow(index, { course_code: e.target.value })}
                inputProps={{ maxLength: 40 }}
                sx={{ flex: 1 }}
              />
              <TextField
                select
                label="Result state"
                value={row.state}
                onChange={(e) => updateRow(index, { state: e.target.value as TranscriptResultState })}
                sx={{ minWidth: 180 }}
              >
                {STATES.map((s) => (
                  <MenuItem key={s.value} value={s.value}>
                    {s.label}
                  </MenuItem>
                ))}
              </TextField>
              <IconButton
                aria-label={`Remove result ${row.course_code || index + 1}`}
                onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
              >
                <DeleteIcon />
              </IconButton>
            </Box>
          ))}
          <Button
            onClick={() => setRows((current) => [...current, { course_code: '', state: 'pending' }])}
            disabled={rows.length >= 500}
          >
            Add result
          </Button>
          {mutation.isError && <TranscriptStateAlert error={classifyTranscriptSaveError(mutation.error)} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!ready || mutation.isPending}>
          Record labels
        </Button>
      </DialogActions>
    </Dialog>
  );
}
