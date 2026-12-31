import { useState, type FormEvent } from 'react';
import { Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import type { CatalogueDraft } from '@/lib/api/feature-catalogue';

const empty = { key: '', name: '', description: '', kind: '', reason: '' };

export function FeatureCatalogueDraft({ busy, submit }: {
  busy: boolean; submit: (draft: CatalogueDraft) => Promise<boolean>;
}) {
  const [form, setForm] = useState(empty);
  const set = (field: keyof typeof empty) => (event: { target: { value: string } }) =>
    setForm(current => ({ ...current, [field]: event.target.value }));
  const ready = form.key.trim() && form.name.trim() && form.kind.trim() && form.reason.trim() && !busy;

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const saved = await submit({
      action: 'OFFER', key: form.key.trim(), name: form.name.trim(), kind: form.kind.trim(),
      description: form.description.trim() || undefined, reason: form.reason.trim(),
    });
    if (saved) setForm(empty);
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" spacing={2} onSubmit={(event) => void send(event)}>
          <Typography variant="h6" component="h2">Draft a feature</Typography>
          <TextField required label="Key" helperText="Letters, digits and . _ : -" value={form.key}
            disabled={busy} onChange={set('key')} slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField required label="Name" value={form.name} disabled={busy} onChange={set('name')}
            slotProps={{ htmlInput: { maxLength: 100 } }} />
          <TextField label="Description (optional)" multiline value={form.description} disabled={busy}
            onChange={set('description')} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <TextField required label="Kind" value={form.kind} disabled={busy} onChange={set('kind')}
            slotProps={{ htmlInput: { maxLength: 50 } }} />
          <TextField required label="Reason" value={form.reason} disabled={busy} onChange={set('reason')}
            slotProps={{ htmlInput: { maxLength: 500 } }} />
          <Button type="submit" variant="contained" disabled={!ready}>Save draft</Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
