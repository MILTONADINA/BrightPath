/**
 * Supervisor attestation of the exact entry version shown (US-92.4, US-92.7).
 *
 * The intent identity is fixed when the dialog opens, so a retry after a
 * network failure replays the same decision instead of creating another. A
 * stale version is never re-sent automatically: the supervisor reloads, reads
 * the current version and decides again.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useSupervisorAttest } from '@/hooks/useTvet/logbookAttest';
import type { SupervisorLogEntry } from './logbook-wire-types';
import { classifyLogbookError, LOGBOOK_ERROR_TEXT, needsReload } from './logbook-errors';
import { newIntentId } from './logbook-view-helpers';

interface AttestEntryDialogProps {
  open: boolean;
  entry: SupervisorLogEntry;
  onClose: () => void;
  /** Reload the server view after a stale-version or superseded answer. */
  onReload: () => void;
}

export function AttestEntryDialog({ open, entry, onClose, onReload }: AttestEntryDialogProps) {
  const [intentId] = useState(newIntentId);
  const [signature, setSignature] = useState('');
  const attest = useSupervisorAttest();
  const errorInfo = attest.error ? classifyLogbookError(attest.error) : null;
  const trimmed = signature.trim();
  // A refusal is a decision: no further attempt is offered from this dialog.
  const blocked =
    !!errorInfo &&
    ['authority_ended', 'site_suspended', 'disputed', 'ungranted', 'disabled'].includes(errorInfo.kind);

  const submit = () => {
    if (!trimmed || trimmed.length > 256) return;
    attest.mutate(
      { entryId: entry.id, entryVersion: entry.entry_version, intentId, signature: trimmed },
      { onSuccess: onClose },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="attest-entry-title" fullWidth maxWidth="sm">
      <DialogTitle id="attest-entry-title">Attest entry version {entry.entry_version}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 1 }}>
          You are attesting exactly this version. If the learner changes it, your attestation
          does not carry over.
        </Typography>
        <Typography variant="subtitle2">{entry.entry_date}</Typography>
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mb: 2 }}>
          {entry.activities_description}
        </Typography>
        {entry.evidence.length === 0 && (
          <Alert severity="info" sx={{ mb: 2 }} role="status">
            No released evidence is attached. A timestamp or photo alone is a claim, not proof
            that work occurred.
          </Alert>
        )}
        <TextField
          label="Attestation statement"
          value={signature}
          onChange={(e) => setSignature(e.target.value)}
          required
          fullWidth
          multiline
          minRows={2}
          slotProps={{ htmlInput: { maxLength: 256 } }}
          helperText="Recorded verbatim with your name and the time the server received it."
          disabled={attest.isPending || blocked}
        />
        {errorInfo && (
          <Alert
            severity={errorInfo.kind === 'stale_version' ? 'warning' : 'error'}
            sx={{ mt: 2 }}
            role="alert"
            action={
              needsReload(errorInfo.kind) ? (
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => {
                    onReload();
                    onClose();
                  }}
                >
                  Reload
                </Button>
              ) : undefined
            }
          >
            {LOGBOOK_ERROR_TEXT[errorInfo.kind]}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          onClick={submit}
          disabled={!trimmed || attest.isPending || blocked || needsReload(errorInfo?.kind ?? 'unknown')}
        >
          {attest.isPending ? 'Attesting…' : `Attest version ${entry.entry_version}`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
