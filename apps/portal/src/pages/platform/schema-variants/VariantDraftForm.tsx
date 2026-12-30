/** Draft one schema variant version. One intent per unchanged attempt. */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAttemptIntent } from '@/components/boarding/custody/use-attempt-intent';
import { classifyCustodyError } from '@/components/boarding/custody/custody-request';
import { draftVariant, type VariantPublication } from '@/lib/api/schema-variants';
import { variantRefusal } from './variant-words';

const EMPTY = { kind: 'curriculum', code: '', name: '', version: '', types: '', availability: 'admitted', replaces: '', from: '', reason: '' };

export function VariantDraftForm({
  publications,
  onSaved,
}: {
  publications: VariantPublication[];
  onSaved: () => void;
}) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const attempt = useAttemptIntent();
  const types = [...new Set(form.types.split(',').map((t) => t.trim()).filter(Boolean))];
  const ready = [form.code, form.name, form.version, form.from, form.reason].every((v) => v.trim()) && types.length > 0;
  const replaceable = publications.filter((p) => p.kind === form.kind && p.code === form.code.trim());
  const field = (label: string, key: keyof typeof EMPTY, max: number, help?: string) => (
    <TextField required fullWidth label={label} value={form[key]} helperText={help} inputProps={{ maxLength: max }}
      onChange={(event) => { setSaved(false); setForm({ ...form, [key]: event.target.value }); }} />
  );

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready || saving) return;
    const body = {
      kind: form.kind,
      code: form.code.trim(),
      name: form.name.trim(),
      version: form.version.trim(),
      institution_types: types,
      availability: form.availability,
      ...(replaceable.some((p) => p.variant_id === form.replaces) ? { supersedes_variant_id: form.replaces } : {}),
      effective_from: new Date(form.from).toISOString(),
      reason: form.reason.trim(),
    };
    setSaving(true);
    setError(null);
    try {
      await draftVariant(body, attempt.intentFor(JSON.stringify(body)));
      attempt.clear();
      setForm(EMPTY);
      setSaved(true);
      onSaved();
    } catch (cause) {
      if (classifyCustodyError(cause).kind !== 'not_confirmed') attempt.clear();
      setError(variantRefusal(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack component="form" spacing={2} noValidate onSubmit={(event) => void submit(event)}>
      <Typography variant="h6" component="h2">New draft</Typography>
      <TextField select label="Kind" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
        {['curriculum', 'calendar', 'accreditor'].map((k) => (
          <MenuItem key={k} value={k} sx={{ minHeight: 48 }}>{k[0].toUpperCase() + k.slice(1)}</MenuItem>
        ))}
      </TextField>
      {field('Code', 'code', 50)}
      {field('Name', 'name', 255)}
      {field('Version', 'version', 50)}
      {field('Institution types', 'types', 1000, 'Separate with commas. Up to 20.')}
      <TextField select label="Availability" value={form.availability}
        onChange={(e) => setForm({ ...form, availability: e.target.value })}>
        <MenuItem value="admitted" sx={{ minHeight: 48 }}>Admitted</MenuItem>
        <MenuItem value="unavailable" sx={{ minHeight: 48 }}>Unavailable (withdraws the line)</MenuItem>
      </TextField>
      {replaceable.length > 0 ? (
        <TextField select label="Replaces (optional)" value={form.replaces}
          onChange={(e) => setForm({ ...form, replaces: e.target.value })}>
          <MenuItem value="" sx={{ minHeight: 48 }}>Nothing</MenuItem>
          {replaceable.map((p) => (
            <MenuItem key={p.id} value={p.variant_id} sx={{ minHeight: 48 }}>
              {p.code}, effective {p.effective_from.slice(0, 10)}
            </MenuItem>
          ))}
        </TextField>
      ) : null}
      <TextField required type="date" label="Effective from" value={form.from} InputLabelProps={{ shrink: true }}
        onChange={(e) => setForm({ ...form, from: e.target.value })} />
      {field('Reason', 'reason', 500)}
      {error ? <Alert severity="error" role="alert">{error}</Alert> : null}
      {saved ? <Alert severity="success">Draft saved. A different operator publishes it.</Alert> : null}
      <Button type="submit" variant="contained" disabled={!ready || saving} sx={{ minHeight: 48 }}>Save draft</Button>
    </Stack>
  );
}
