/**
 * School settings: archive a school (feature 36 FR-013, BP-SCHOOL-ARCHIVE-001).
 * Archive is its own transition: it never renames, moves or deletes. The
 * confirmation binds the exact school name and the consequence; the server
 * decides authority (leaf scope, grant and a fresh step-up).
 */
import { useRef, useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ExactLiteralConfirm from '../ExactLiteralConfirm';
import {
  OFFLINE_COPY,
  isOnline,
  literalMatches,
  newIntentId,
  type TopologyNode,
  saveFailureMessage,
} from '../lifecycle-screen-shared';
import { organizationRefusalMessage, postLifecycleMutation } from './organization-screen-shared';

export interface SchoolArchive {
  id: string;
  organization_id: string;
  archived_at: string;
  blocked_operations: string[];
}

interface SchoolArchiveDialogProps {
  open: boolean;
  school: TopologyNode;
  onClose: () => void;
  onArchived: (archive: SchoolArchive) => void;
}

export default function SchoolArchiveDialog({ open, school, onClose, onArchived }: SchoolArchiveDialogProps) {
  const [reason, setReason] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [intentId, setIntentId] = useState(newIntentId);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setReason('');
    setConfirmation('');
    setError(null);
    setIntentId(newIntentId());
  }, [open, school.id]);

  const reasonOk = reason.trim().length >= 3 && reason.trim().length <= 500;
  const ready = reasonOk && literalMatches(confirmation, school.name) && !saving;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!ready) return;
    if (!isOnline()) {
      setError(OFFLINE_COPY);
      return;
    }
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError(null);
    try {
      const archive = await postLifecycleMutation<SchoolArchive>(
        `/organization/schools/${school.id}/archive`,
        intentId,
        { reason: reason.trim() },
      );
      onArchived(archive);
    } catch (err) {
      // Input and intent are preserved so the same request can be retried.
      setError(saveFailureMessage(err, organizationRefusalMessage));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} aria-labelledby="school-archive-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="school-archive-title">Archive {school.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography variant="body2" id="school-archive-consequence">
              Archiving is not deletion. After archiving:
            </Typography>
            <List dense aria-labelledby="school-archive-consequence" sx={{ listStyleType: 'disc', pl: 3 }}>
              <ListItem sx={{ display: 'list-item' }}>
                All academic, financial and staff history is kept and stays readable and exportable.
              </ListItem>
              <ListItem sx={{ display: 'list-item' }}>
                Staff assignments are kept; nothing is removed or reassigned.
              </ListItem>
              <ListItem sx={{ display: 'list-item' }}>
                Staff can no longer be transferred into or out of this school.
              </ListItem>
            </List>
            {error && (
              <Alert severity="error" role="alert">
                {error}
              </Alert>
            )}
            <TextField
              id="school-archive-reason"
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              multiline
              minRows={2}
              disabled={saving}
              inputProps={{ maxLength: 500 }}
              helperText="At least 3 characters. Recorded in the school's history."
              fullWidth
            />
            <ExactLiteralConfirm
              id="school-archive-confirm"
              literal={school.name}
              instruction="Type the school name to confirm the archive. History is retained."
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
          <Button
            type="submit"
            variant="contained"
            color="warning"
            disabled={!ready}
            startIcon={saving ? <CircularProgress size={16} /> : undefined}
          >
            Archive school
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
