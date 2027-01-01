/**
 * School settings: rename a school by appending a display-name version
 * (feature 36 FR-016, BP-SCHOOL-RENAME-001). The request names only the new
 * label and the version it replaces (`base_version`); the school's identity,
 * group and records never change, and a label grants no access. A stale
 * version is refused by the server; the dialog then shows the current version
 * and asks for a fresh confirmation (a new intent), never a silent overwrite.
 */
import { useRef, useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { OFFLINE_COPY, isOnline, newIntentId, refusalCode, type TopologyNode, saveFailureMessage } from '../lifecycle-screen-shared';
import { organizationRefusalMessage, postLifecycleMutation, refusalDetails } from './organization-screen-shared';

/** One appended display-name version, as the server returns it. */
export interface SchoolNameVersion {
  id: string;
  organization_id: string;
  version: number;
  display_name: string;
  previous_name: string;
  created_at: string;
}

interface SchoolRenameDialogProps {
  open: boolean;
  school: TopologyNode;
  /** Last version this screen saw (0 when none is recorded yet). */
  baseVersion?: number;
  onClose: () => void;
  onRenamed: (version: SchoolNameVersion) => void;
}

export default function SchoolRenameDialog({ open, school, baseVersion = 0, onClose, onRenamed }: SchoolRenameDialogProps) {
  const [name, setName] = useState(school.name);
  const [base, setBase] = useState(baseVersion);
  const [intentId, setIntentId] = useState(newIntentId);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<SchoolNameVersion | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(school.name);
    setBase(baseVersion);
    setError(null);
    setSaved(null);
    setIntentId(newIntentId());
  }, [open, school.id, school.name, baseVersion]);

  const trimmed = name.trim();
  const ready = trimmed.length >= 1 && trimmed.length <= 255 && trimmed !== school.name && !saving && !saved;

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
      const version = await postLifecycleMutation<SchoolNameVersion>(
        `/organization/schools/${school.id}/name-versions`,
        intentId,
        { display_name: trimmed, base_version: base },
      );
      setSaved(version);
    } catch (err) {
      setError(saveFailureMessage(err, organizationRefusalMessage));
      const current = refusalDetails(err)?.current_version;
      if (refusalCode(err) === 'SCHOOL.NAME.VERSION_CONFLICT' && typeof current === 'number') {
        // A different base is a different request: it needs a new intent.
        setBase(current);
        setIntentId(newIntentId());
      }
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  const close = () => {
    if (saved) onRenamed(saved);
    else onClose();
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : close} aria-labelledby="school-rename-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="school-rename-title">Rename {school.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>
              Only the display name changes. The school keeps its identity, group, records and
              history, and a name never changes anyone&apos;s access.
            </DialogContentText>
            {error && (
              <Alert severity="error" role="alert">
                {error}
              </Alert>
            )}
            {saved ? (
              <Alert severity="success" role="status">
                <Typography variant="body2">
                  Saved as name version {saved.version}: “{saved.display_name}”.
                </Typography>
                <Typography variant="body2">Previous name: “{saved.previous_name}”.</Typography>
              </Alert>
            ) : (
              <TextField
                id="school-rename-name"
                label="New school name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                disabled={saving}
                inputProps={{ maxLength: 255 }}
                helperText={`Replaces name version ${base}.`}
                fullWidth
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={close} disabled={saving}>
            {saved ? 'Done' : 'Cancel'}
          </Button>
          {!saved && (
            <Button type="submit" variant="contained" disabled={!ready} startIcon={saving ? <CircularProgress size={16} /> : undefined}>
              Save name
            </Button>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
}
