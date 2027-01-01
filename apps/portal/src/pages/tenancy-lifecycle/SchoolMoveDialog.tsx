import { postLifecycleMutation } from './organization/organization-screen-shared';
/**
 * School settings: move a leaf school to another group root of the same
 * organization (feature 36 FR-015, BP-SCHOOL-MOVE-001). The server decides
 * authority (source and destination); this dialog only collects the request
 * and renders the server's answer. Online-only: nothing is queued.
 */
import { useRef, useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ExactLiteralConfirm from './ExactLiteralConfirm';
import {
  OFFLINE_COPY,
  isOnline,
  literalMatches,
  newIntentId,
  type TopologyNode,
  saveFailureMessage,
} from './lifecycle-screen-shared';

interface SchoolMoveDialogProps {
  open: boolean;
  school: TopologyNode;
  groups: TopologyNode[];
  onClose: () => void;
  onMoved: () => void;
}

export default function SchoolMoveDialog({ open, school, groups, onClose, onMoved }: SchoolMoveDialogProps) {
  const [destination, setDestination] = useState('');
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    // A new dialog session is a new intent; a retry inside it reuses the same one.
    setDestination('');
    setReason('');
    setConfirmation('');
    setError(null);
    setIntentId(newIntentId());
  }, [open, school.id]);

  const choices = groups.filter((g) => g.id !== school.parent_organization_id);
  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;
  const ready =
    destination !== '' && reasonOk && literalMatches(confirmation, school.name) && !saving;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready || !school.parent_organization_id) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError(null);
    try {
      await postLifecycleMutation(
        `/organization/schools/${school.id}/move`,
        intentId,
        {
          destination_parent_id: destination,
          expected_parent_id: school.parent_organization_id,
          reason: reason.trim(),
        },
      );
      onMoved();
    } catch (err) {
      // Input is preserved so the same intent can be retried.
      setError(saveFailureMessage(err));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} aria-labelledby="school-move-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="school-move-title">Move {school.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {error && (
              <Alert severity="error" role="alert">
                {error}
              </Alert>
            )}
            {choices.length === 0 ? (
              <Alert severity="info">There is no other group in your organization to move this school to.</Alert>
            ) : (
              <TextField
                select
                id="school-move-destination"
                label="Destination group"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                required
                fullWidth
              >
                {choices.map((g) => (
                  <MenuItem key={g.id} value={g.id}>
                    {g.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <TextField
              id="school-move-reason"
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              multiline
              minRows={2}
              inputProps={{ maxLength: 500 }}
              helperText="At least 3 characters. Recorded in the school's history."
              fullWidth
            />
            <ExactLiteralConfirm
              id="school-move-confirm"
              literal={school.name}
              instruction="Type the school name to confirm. The school's records, staff and history stay with it."
              value={confirmation}
              onChange={setConfirmation}
              disabled={saving}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={!ready} startIcon={saving ? <CircularProgress size={16} /> : undefined}>
            Move school
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
