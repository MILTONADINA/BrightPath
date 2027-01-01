/**
 * School settings: add a school under a group (feature 36 FR-014,
 * BP-SCHOOL-CREATE-001). The server creates the school and its profile as one
 * pair; this dialog only collects the request. A retry inside one dialog
 * session reuses the same intent, so a lost response never creates a second
 * school. Online-only: nothing is queued.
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
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { InstitutionLevelSelect } from '@/components/institution/InstitutionLevelSelect';
import type { InstitutionLevel } from '@/lib/constants/institution-levels';
import { OFFLINE_COPY, isOnline, newIntentId, type TopologyNode, saveFailureMessage } from '../lifecycle-screen-shared';
import {
  SCHOOL_TYPE_OPTIONS,
  organizationRefusalMessage,
  postLifecycleMutation,
} from './organization-screen-shared';

export interface SchoolCreation {
  id: string;
  organization_id: string;
  school_id: string;
  group_root_id: string;
  display_name: string;
}

interface SchoolCreateDialogProps {
  open: boolean;
  groups: TopologyNode[];
  onClose: () => void;
  onCreated: (creation: SchoolCreation) => void;
}

export default function SchoolCreateDialog({ open, groups, onClose, onCreated }: SchoolCreateDialogProps) {
  const [groupId, setGroupId] = useState('');
  const [name, setName] = useState('');
  const [schoolType, setSchoolType] = useState('');
  const [level, setLevel] = useState<InstitutionLevel | ''>('');
  const [intentId, setIntentId] = useState(newIntentId);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onlyGroupId = groups.length === 1 ? groups[0].id : '';

  useEffect(() => {
    if (!open) return;
    // A new dialog session is a new intent; a retry inside it reuses the same one.
    setGroupId(onlyGroupId);
    setName('');
    setSchoolType('');
    setLevel('');
    setError(null);
    setIntentId(newIntentId());
  }, [open, onlyGroupId]);

  const trimmed = name.trim();
  const ready = groupId !== '' && trimmed.length >= 1 && trimmed.length <= 255 && schoolType !== '' && level !== '' && !saving;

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
      const creation = await postLifecycleMutation<SchoolCreation>('/organization/schools', intentId, {
        group_root_id: groupId,
        display_name: trimmed,
        school_type: schoolType,
        institution_level: level,
      });
      onCreated(creation);
    } catch (err) {
      // Input and intent are preserved so the same request can be retried.
      setError(saveFailureMessage(err, organizationRefusalMessage));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} aria-labelledby="school-create-title" fullWidth maxWidth="sm">
      <form onSubmit={(event) => { void handleSubmit(event); }} noValidate>
        <DialogTitle id="school-create-title">Add a school</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>
              The school and its profile are created together. If the connection drops, retry here:
              the same request never creates a second school.
            </DialogContentText>
            {error && (
              <Alert severity="error" role="alert">
                {error}
              </Alert>
            )}
            {groups.length === 0 ? (
              <Alert severity="info">Your organization has no group to add a school to.</Alert>
            ) : (
              <TextField
                select
                id="school-create-group"
                label="Group"
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                required
                fullWidth
              >
                {groups.map((g) => (
                  <MenuItem key={g.id} value={g.id}>
                    {g.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            <TextField
              id="school-create-name"
              label="School name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              inputProps={{ maxLength: 255 }}
              fullWidth
            />
            <TextField
              select
              id="school-create-type"
              label="School type"
              value={schoolType}
              onChange={(e) => setSchoolType(e.target.value)}
              required
              fullWidth
            >
              {SCHOOL_TYPE_OPTIONS.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            <InstitutionLevelSelect id="school-create-level" value={level} onChange={setLevel} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={!ready} startIcon={saving ? <CircularProgress size={16} /> : undefined}>
            Add school
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
