/**
 * Opens one exit custody work item (feature-16 US-16.6). Every kind is a
 * record-only work item: a disputed amount or missing property never holds
 * wages (FR-019 / BP-EMPLOYMENT-WAGE-RIGHTS-001). The reference is optional and
 * is a pointer to a record held elsewhere, not free-text evidence.
 */
import { useRef, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { CUSTODY_ITEM_KINDS, newIntentId, openCustodyItem, type CustodyItem, type CustodyItemKind } from '../../employmentApi';
import { classifyEmploymentError, type EmploymentErrorKind } from '../../employmentErrors';
import { ErrorState } from '../PageStates';
import { ITEM_KIND_LABELS } from './ExitItemRow.helpers';

export function AddCustodyItemForm({
  staffId,
  transitionId,
  online,
  onAdded,
}: {
  staffId: string;
  transitionId: string;
  online: boolean;
  onAdded: (item: CustodyItem) => void;
}) {
  const [kind, setKind] = useState<CustodyItemKind | ''>('');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<EmploymentErrorKind | null>(null);
  const intentRef = useRef(newIntentId());

  const change = (next: { kind?: CustodyItemKind | ''; reference?: string }) => {
    if (next.kind !== undefined) setKind(next.kind);
    if (next.reference !== undefined) setReference(next.reference);
    setFailure(null);
    intentRef.current = newIntentId();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submit();
  };

  const submit = async () => {
    if (!kind) return;
    setBusy(true);
    setFailure(null);
    try {
      const ref = reference.trim();
      const item = await openCustodyItem(
        staffId,
        transitionId,
        { item_kind: kind, ...(ref ? { evidence_ref: ref } : {}) },
        intentRef.current,
      );
      onAdded(item);
      setKind('');
      setReference('');
      intentRef.current = newIntentId();
    } catch (error) {
      setFailure(classifyEmploymentError(error).kind);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={onSubmit} aria-labelledby="add-item-title" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id="add-item-title" component="h2" variant="h6">
        Add a work item
      </Typography>
      {failure && <ErrorState kind={failure} onRetry={() => void submit()} />}
      <TextField select id="custody-kind" label="Work item" value={kind} onChange={(e) => change({ kind: e.target.value as CustodyItemKind })}>
        {CUSTODY_ITEM_KINDS.map((k) => (
          <MenuItem key={k} value={k}>{ITEM_KIND_LABELS[k]}</MenuItem>
        ))}
      </TextField>
      <TextField
        id="custody-reference"
        label="Record reference (optional)"
        value={reference}
        helperText="A reference to where the record is kept, such as a form number. Do not enter personal details."
        slotProps={{ htmlInput: { maxLength: 200 } }}
        onChange={(e) => change({ reference: e.target.value })}
      />
      <Box>
        <Button type="submit" variant="contained" disabled={!kind || busy || !online}>
          {busy ? 'Adding…' : 'Add work item'}
        </Button>
      </Box>
    </Box>
  );
}
