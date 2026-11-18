/**
 * Raise and resolve a logbook dispute (US-92.4). A dispute is resolved only by
 * a recorded human decision: there is no timeout path and no default outcome,
 * so an unresolved dispute never becomes approved.
 */

import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useRaiseLogbookDispute, useResolveLogbookDispute } from '@/hooks/useTvet/logbookAttest';
import { classifyLogbookError, LOGBOOK_ERROR_TEXT, needsReload } from './logbook-errors';
import { newIntentId } from './logbook-view-helpers';

function ErrorAlert({ error, onReload }: { error: unknown; onReload: () => void }) {
  if (!error) return null;
  const info = classifyLogbookError(error);
  return (
    <Alert
      severity="error"
      role="alert"
      sx={{ mt: 2 }}
      action={
        needsReload(info.kind) ? (
          <Button color="inherit" size="small" onClick={onReload}>
            Reload
          </Button>
        ) : undefined
      }
    >
      {LOGBOOK_ERROR_TEXT[info.kind]}
    </Alert>
  );
}

interface RaiseProps {
  open: boolean;
  entryId: string;
  entryVersion: number;
  onClose: () => void;
  onReload: () => void;
}

export function RaiseDisputeDialog({ open, entryId, entryVersion, onClose, onReload }: RaiseProps) {
  const [intentId] = useState(newIntentId);
  const [reason, setReason] = useState('');
  const raise = useRaiseLogbookDispute();
  const trimmed = reason.trim();
  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="raise-dispute-title" fullWidth maxWidth="sm">
      <DialogTitle id="raise-dispute-title">Dispute entry version {entryVersion}</DialogTitle>
      <DialogContent>
        <Typography variant="body2" sx={{ mb: 2 }}>
          A disputed version cannot be attested. It stays disputed until a person resolves it;
          it is never approved because time passes.
        </Typography>
        <TextField
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          fullWidth
          multiline
          minRows={3}
          slotProps={{ htmlInput: { maxLength: 1000 } }}
          disabled={raise.isPending}
        />
        <ErrorAlert error={raise.error} onReload={() => { onReload(); onClose(); }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          color="error"
          disabled={!trimmed || raise.isPending}
          onClick={() =>
            raise.mutate({ entryId, entryVersion, intentId, reason: trimmed }, { onSuccess: onClose })
          }
        >
          {raise.isPending ? 'Recording…' : 'Record dispute'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

interface ResolveProps {
  open: boolean;
  disputeId: string;
  onClose: () => void;
  onReload: () => void;
}

export function ResolveDisputeDialog({ open, disputeId, onClose, onReload }: ResolveProps) {
  const [intentId] = useState(newIntentId);
  const [reason, setReason] = useState('');
  // No preselected outcome: the decider must choose one explicitly.
  const [outcome, setOutcome] = useState<'upheld' | 'dismissed' | ''>('');
  const resolve = useResolveLogbookDispute();
  const trimmed = reason.trim();
  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="resolve-dispute-title" fullWidth maxWidth="sm">
      <DialogTitle id="resolve-dispute-title">Resolve dispute</DialogTitle>
      <DialogContent>
        <FormLabel id="resolve-outcome-label">Decision</FormLabel>
        <RadioGroup
          aria-labelledby="resolve-outcome-label"
          value={outcome}
          onChange={(e) => setOutcome(e.target.value as 'upheld' | 'dismissed')}
        >
          <FormControlLabel
            value="upheld"
            control={<Radio />}
            label="Uphold: this version stays unattestable and must be corrected"
          />
          <FormControlLabel
            value="dismissed"
            control={<Radio />}
            label="Dismiss: release the hold; the entry is still unverified until attested"
          />
        </RadioGroup>
        <TextField
          label="Reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          required
          fullWidth
          multiline
          minRows={3}
          sx={{ mt: 2 }}
          slotProps={{ htmlInput: { maxLength: 1000 } }}
          disabled={resolve.isPending}
        />
        <ErrorAlert error={resolve.error} onReload={() => { onReload(); onClose(); }} />
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="contained"
          disabled={!trimmed || !outcome || resolve.isPending}
          onClick={() =>
            outcome &&
            resolve.mutate({ disputeId, intentId, outcome, reason: trimmed }, { onSuccess: onClose })
          }
        >
          {resolve.isPending ? 'Recording…' : 'Record decision'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
