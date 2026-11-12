/**
 * US-74.1: a correction is a NEW submission linked to the original (never an
 * overwrite). The dialog is pre-filled from the original submission and its
 * typed corrections; it submits only online and never queues.
 */
import { useRef, useState } from 'react';
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, List, ListItem, TextField, Typography,
} from '@mui/material';
import {
  submitExchange, toExchangeProblem, type ExchangeCorrection, type ExchangeProblem,
  type ExchangeSubmission, type ExchangeSubmitRecord,
} from '@/lib/api/provider-data-exchange';
import { ExchangeProblemAlert } from './ExchangeStates';
import { correctionLine, submissionStatusLabel } from './exchange-copy';

interface Props {
  original: ExchangeSubmission;
  corrections: ExchangeCorrection[];
  isOnline: boolean;
  onClose: () => void;
  onSubmitted: (s: ExchangeSubmission) => void;
}

const FIELD_IDS = { schema_version: 'correction-schema-version', external_identifier: 'correction-records', records: 'correction-records' };

function parseRecords(text: string): ExchangeSubmitRecord[] | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (!Array.isArray(parsed) || parsed.length === 0 || parsed.length > 100) return null;
    return parsed as ExchangeSubmitRecord[];
  } catch {
    return null;
  }
}

export function CorrectionDialog({ original, corrections, isOnline, onClose, onSubmitted }: Props) {
  const [schemaVersion, setSchemaVersion] = useState(original.schema_version);
  const [recordsText, setRecordsText] = useState('');
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [problem, setProblem] = useState<ExchangeProblem | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<ExchangeSubmission | null>(null);
  const intentId = useRef<string>(crypto.randomUUID());

  async function submit() {
    const records = parseRecords(recordsText);
    if (!records) {
      setRecordsError('Enter between 1 and 100 corrected records as a JSON list.');
      return;
    }
    setRecordsError(null);
    setBusy(true);
    setProblem(null);
    try {
      const created = await submitExchange(intentId.current, {
        connection: original.connection,
        schema_version: schemaVersion.trim(),
        purpose: original.purpose,
        corrects_submission_id: original.id,
        records,
      });
      setDone(created);
      onSubmitted(created);
    } catch (error: unknown) {
      setProblem(toExchangeProblem(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} aria-labelledby="correction-title" fullWidth maxWidth="sm">
      <DialogTitle id="correction-title">New corrected submission</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 1 }}>
          This creates a new submission that corrects the original from {original.created_at.slice(0, 10)}.
          The original and its receipts are kept unchanged.
        </Typography>
        {corrections.length > 0 && (
          <List dense aria-label="Corrections requested">
            {corrections.map((c, i) => (<ListItem key={`${c.field}-${i}`} sx={{ display: 'list-item' }}>{correctionLine(c)}</ListItem>))}
          </List>
        )}
        {problem && <ExchangeProblemAlert problem={problem} fieldIds={FIELD_IDS} />}
        {done ? (
          <Typography role="status" aria-live="polite">{submissionStatusLabel(done)}</Typography>
        ) : (
          <>
            <TextField label="Connection" value={original.connection} fullWidth margin="dense" slotProps={{ input: { readOnly: true } }} />
            <TextField label="Purpose" value={original.purpose} fullWidth margin="dense" slotProps={{ input: { readOnly: true } }} />
            <TextField id={FIELD_IDS.schema_version} label="Schema version" value={schemaVersion} required fullWidth margin="dense"
              onChange={(e) => setSchemaVersion(e.target.value)} />
            <TextField id={FIELD_IDS.records} label="Corrected records (JSON list)" value={recordsText} required fullWidth multiline minRows={4}
              margin="dense" error={recordsError !== null} helperText={recordsError ?? 'Each record: internal_id, record_date, values.'}
              onChange={(e) => setRecordsText(e.target.value)} />
          </>
        )}
        {!isOnline && <Typography variant="body2">Submitting is unavailable offline. Nothing is saved to send later.</Typography>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{done ? 'Close' : 'Cancel'}</Button>
        {!done && (
          <Button variant="contained" disabled={!isOnline || busy || schemaVersion.trim() === ''} onClick={() => void submit()}>
            {busy ? 'Checking…' : 'Check and submit correction'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
