import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  bindEvidence,
  EVIDENCE_SOURCES,
  itemStateText,
  messageFor,
  newAttempt,
  type Attempt,
  type EvidenceSource,
  type ReadinessItem,
} from './professionalRegistrationApi';

const SOURCE_TEXT: Record<EvidenceSource, string> = {
  institution_record: 'Institution record',
  uploaded_document: 'Uploaded document (never verifies an item)',
  placement_dates: 'Placement dates (never verify completion)',
};

interface Props {
  caseId: string;
  items: ReadinessItem[];
  online: boolean;
  onBound: (corrected: boolean) => void;
}

/**
 * FR-019 bind (or correct) evidence for one checklist item. The client never
 * sends a verification state: the server derives it. Binding against an item
 * that already has evidence supersedes that binding (a correction), which
 * keeps prior provenance and marks readiness stale on the server.
 */
export function EvidenceForm({ caseId, items, online, onBound }: Props) {
  const [itemId, setItemId] = useState('');
  const [source, setSource] = useState<EvidenceSource | ''>('');
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const attempt = useRef<Attempt | null>(null);
  const item = items.find((i) => i.checklist_item_id === itemId);
  const complete = Boolean(item && source && ref.trim());

  const reset = () => {
    attempt.current = null;
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!item || !source || !ref.trim() || busy || !online) return;
    setBusy(true);
    setError(null);
    attempt.current ??= newAttempt();
    const corrected = Boolean(item.binding_id);
    try {
      await bindEvidence(caseId, attempt.current, {
        checklist_item_id: item.checklist_item_id,
        evidence_source: source,
        evidence_ref: ref.trim(),
        supersedes_binding_id: item.binding_id,
      });
      attempt.current = null;
      setRef('');
      onBound(corrected);
    } catch (err) {
      setError(messageFor(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box component="form" onSubmit={(e) => { void submit(e); }} noValidate aria-labelledby="evidence-heading">
      <Typography id="evidence-heading" variant="h6" component="h2" gutterBottom>
        Bind evidence
      </Typography>
      <Stack spacing={2} sx={{ maxWidth: 520 }}>
        <TextField
          select
          label="Checklist item"
          required
          value={itemId}
          onChange={(e) => {
            reset();
            setItemId(e.target.value);
          }}
          size="small"
        >
          {items.map((i) => (
            <MenuItem key={i.checklist_item_id} value={i.checklist_item_id}>
              {i.label} ({itemStateText(i.state)})
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Evidence source"
          required
          value={source}
          onChange={(e) => {
            reset();
            setSource(e.target.value as EvidenceSource);
          }}
          size="small"
        >
          {EVIDENCE_SOURCES.map((s) => (
            <MenuItem key={s} value={s}>
              {SOURCE_TEXT[s]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Evidence reference"
          required
          value={ref}
          onChange={(e) => {
            reset();
            setRef(e.target.value);
          }}
          size="small"
          inputProps={{ maxLength: 300 }}
          helperText="Verification is decided by the server from the institution record, not by this form."
        />
        {item?.binding_id && (
          <Typography variant="body2" role="note">
            This item already has evidence. Saving corrects it: the prior binding is kept and readiness becomes stale.
          </Typography>
        )}
        {error && (
          <Alert severity="error" role="alert">
            {error}
          </Alert>
        )}
        <Box>
          <Button type="submit" variant="contained" disabled={!complete || busy || !online}>
            {busy ? 'Saving…' : item?.binding_id ? 'Correct evidence' : 'Bind evidence'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
