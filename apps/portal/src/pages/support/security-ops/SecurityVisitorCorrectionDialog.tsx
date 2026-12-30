import { useEffect, useState, type ChangeEvent } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  VISITOR_OPTIONAL_FIELDS,
  useCorrectSecurityVisitorEntry,
  type SecurityVisitorEntry,
} from '@/hooks/useSecurityOperations';
import { newSecurityOpsIntentId } from './security-ops-shared';
import { SecurityOpsRefusal } from './SecurityOpsStates';
import { VISITOR_FIELD_LABELS } from './SecurityVisitorEntryForm.helpers';

/**
 * FR-015: a reasoned correction is APPENDED to the entry's history; the
 * original entry is never rewritten. Only fields that already exist on the
 * entry can be corrected, so a correction never adds identity the school's
 * procedure did not collect. Only changed fields are sent.
 */
type Editable = 'visitor_name' | 'purpose' | 'host_name' | (typeof VISITOR_OPTIONAL_FIELDS)[number];

function editableFields(entry: SecurityVisitorEntry): Editable[] {
  const base: Editable[] = ['visitor_name', 'purpose', 'host_name'];
  return [...base, ...VISITOR_OPTIONAL_FIELDS.filter((f) => typeof entry[f] === 'string')];
}

function currentValue(entry: SecurityVisitorEntry, f: Editable): string {
  const v = entry[f];
  return typeof v === 'string' ? v : '';
}

export function SecurityVisitorCorrectionDialog({
  entry,
  onClose,
}: {
  entry: SecurityVisitorEntry | null;
  onClose: () => void;
}) {
  const correct = useCorrectSecurityVisitorEntry();
  const [values, setValues] = useState<Partial<Record<Editable, string>>>({});
  const [reason, setReason] = useState('');
  const [intentId, setIntentId] = useState(newSecurityOpsIntentId);
  const [failure, setFailure] = useState<unknown>(null);

  useEffect(() => {
    if (!entry) return;
    const init: Partial<Record<Editable, string>> = {};
    for (const f of editableFields(entry)) init[f] = currentValue(entry, f);
    setValues(init);
    setReason('');
    setFailure(null);
    setIntentId(newSecurityOpsIntentId());
  }, [entry]);

  if (!entry) return null;
  const fields = editableFields(entry);
  const changes: Record<string, string> = {};
  for (const f of fields) {
    const next = (values[f] ?? '').trim();
    if (next !== '' && next !== currentValue(entry, f)) changes[f] = next;
  }
  const canSave = reason.trim() !== '' && Object.keys(changes).length > 0 && !correct.isPending;

  const touch = (setter: () => void) => {
    setter();
    setIntentId(newSecurityOpsIntentId());
  };

  const save = () => {
    if (!canSave) return;
    correct.mutate(
      { recordId: entry.id, intentId, body: { reason: reason.trim(), ...changes } },
      { onSuccess: () => onClose(), onError: (err) => setFailure(err) },
    );
  };

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="visitor-correction-title">
      <DialogTitle id="visitor-correction-title">Correct a visitor entry</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          The original entry is kept. This correction is added to its history with your reason.
        </Typography>
        <Stack spacing={2}>
          {fields.map((f) => (
            <TextField
              key={f}
              id={`correction-${f}`}
              label={VISITOR_FIELD_LABELS[f]}
              value={values[f] ?? ''}
              onChange={(e: ChangeEvent<HTMLInputElement>) =>
                touch(() => setValues((v) => ({ ...v, [f]: e.target.value })))
              }
              fullWidth
            />
          ))}
          <TextField
            id="correction-reason"
            label="Reason for the correction"
            value={reason}
            onChange={(e: ChangeEvent<HTMLInputElement>) => touch(() => setReason(e.target.value))}
            required
            multiline
            minRows={2}
            inputProps={{ maxLength: 500 }}
            fullWidth
          />
        </Stack>
        <SecurityOpsRefusal error={failure} onRetry={canSave ? save : undefined} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} sx={{ minHeight: 48 }}>
          Cancel
        </Button>
        <Button variant="contained" onClick={save} disabled={!canSave} sx={{ minHeight: 48 }}>
          {correct.isPending ? 'Saving' : 'Add correction'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default SecurityVisitorCorrectionDialog;
