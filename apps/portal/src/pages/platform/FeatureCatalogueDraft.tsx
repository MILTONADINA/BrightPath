import { useState, type FormEvent } from 'react';
import { Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material';
import type { CatalogueDraft } from '@/lib/api/feature-catalogue';
import { toMinor } from '@/components/owner/plan-money';

const blank = () => ({ key: crypto.randomUUID(), name: '', description: '', kind: '', reason: '', price: '', currency: '' });

export function FeatureCatalogueDraft({ busy, submit }: {
  busy: boolean; submit: (draft: CatalogueDraft) => Promise<boolean>;
}) {
  const [form, setForm] = useState(blank);
  const set = (field: keyof typeof form) => (event: { target: { value: string } }) =>
    setForm(current => ({ ...current, [field]: event.target.value }));
  const currency = form.currency.trim().toUpperCase();
  const typed = form.price.trim();
  const minor = toMinor(typed, currency);
  const priced = (!typed && !currency) || minor !== null;
  const ready = form.key.trim() && form.name.trim() && form.kind.trim() && form.reason.trim() && priced && !busy;

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    const saved = await submit({
      action: 'OFFER', key: form.key.trim(), name: form.name.trim(), kind: form.kind.trim(),
      price_minor: minor?.toString(), currency: currency || undefined,
      description: form.description.trim() || undefined, reason: form.reason.trim(),
    });
    if (saved) setForm(blank());
  }

  return (
    <Card variant="outlined">
      <CardContent>
        <Stack component="form" spacing={2} onSubmit={(event) => void send(event)}>
          <Typography variant="h6" component="h2">Draft a feature</Typography>
          <TextField label="Base price" required={!!form.currency} value={form.price} onChange={set('price')}
            disabled={busy} error={!priced}
            helperText="Required for publication. Enter 0 for a free feature. No finer than the currency\u2019s smallest unit." />
          <TextField label="Currency" required={!!form.price} value={form.currency} onChange={set('currency')}
            disabled={busy} helperText="Three-letter currency code" />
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
