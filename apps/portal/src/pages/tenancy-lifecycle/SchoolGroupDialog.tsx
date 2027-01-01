import { useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { newIntentId, saveFailureMessage } from './lifecycle-screen-shared';
import { organizationRefusalMessage, postLifecycleMutation, useOnline } from './organization/organization-screen-shared';

export default function SchoolGroupDialog({ onCreated }: { onCreated: () => void }) {
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const intent = useRef('');
  const pending = useRef(false);
  const save = async () => {
    if (!online || pending.current || !name.trim()) return;
    pending.current = true;
    setSaving(true);
    setError(null);
    try {
      await postLifecycleMutation('/organization/schools/groups', intent.current, { name: name.trim() });
      setOpen(false);
      onCreated();
    } catch (err) {
      setError(saveFailureMessage(err, organizationRefusalMessage));
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  return <>
    <Button disabled={!online} onClick={() => {
      intent.current = newIntentId();
      setError(null);
      setName('');
      setOpen(true);
    }}>Add group</Button>
    <Dialog open={open} onClose={saving ? undefined : () => setOpen(false)} aria-labelledby="group-title">
      <DialogTitle id="group-title">Add group</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField label="Group name" margin="normal" required disabled={saving} value={name}
          slotProps={{ htmlInput: { maxLength: 255 } }} onChange={event => setName(event.target.value)} />
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={() => setOpen(false)}>Cancel</Button>
        <Button disabled={!online || saving || !name.trim()} onClick={() => void save()}>Create group</Button>
      </DialogActions>
    </Dialog>
  </>;
}
