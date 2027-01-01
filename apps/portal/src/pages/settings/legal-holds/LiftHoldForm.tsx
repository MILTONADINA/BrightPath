import { useState, type FormEvent } from 'react';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { useHoldSubmit } from './useHoldSubmit';

interface Props {
  organizationId: string;
  holdId: string;
  online: boolean;
  saved: (message: string) => void;
  close: () => void;
}

export default function LiftHoldForm({ organizationId, holdId, online, saved, close }: Props) {
  const [form, setForm] = useState({ reason: '', evidence: '' });
  const { submit, saving, error, setError } = useHoldSubmit(saved);

  function send(event: FormEvent) {
    event.preventDefault();
    const reason = form.reason.trim();
    const evidence = form.evidence.trim();
    if (!online) return;
    if (!reason || !evidence) {
      setError('Give the reason and the evidence reference.');
      return;
    }
    void submit([organizationId, holdId, reason, evidence],
      intent => ({ lift: holdId, organizationId, reason, evidence, intent }), 'Hold lifted.');
  }

  return <Stack component="form" spacing={2} noValidate aria-label="Lift hold" onSubmit={send}>
    <TextField required label="Reason for lifting" value={form.reason} disabled={saving}
      slotProps={{ htmlInput: { maxLength: 500 } }}
      onChange={event => setForm({ ...form, reason: event.target.value })} />
    <TextField required label="Evidence reference" value={form.evidence} disabled={saving}
      slotProps={{ htmlInput: { maxLength: 200 } }}
      onChange={event => setForm({ ...form, evidence: event.target.value })} />
    {error && <Alert severity="error">{error}</Alert>}
    <Stack direction="row" spacing={1}>
      <Button type="submit" variant="contained" disabled={!online || saving}>Lift hold</Button>
      <Button onClick={close} disabled={saving}>Cancel</Button>
    </Stack>
  </Stack>;
}
