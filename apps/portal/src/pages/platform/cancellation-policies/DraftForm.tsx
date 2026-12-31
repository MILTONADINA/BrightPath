/** Every term is what the operator typed: nothing is defaulted or supplied (J136). */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useStepUp } from '@/components/web-session/useStepUp';
import { mutationErrorMessage } from '@/pages/tenancy-lifecycle/platform/platform-lifecycle-shared';
import { newIntentId } from '@/pages/tenancy-lifecycle/lifecycle-screen-shared';
import { RETAINED_PATHS, saveDraft } from './cancellation-policies-api';

const DAY_FIELDS = [
  { name: 'notice', label: 'Notice period (days)' },
  { name: 'appeal', label: 'Appeal period (days)' },
  { name: 'reactivation', label: 'Reactivation window (days)' },
] as const;

const EMPTY = { notice: '', appeal: '', reactivation: '', source: '', reason: '', from: '', to: '' };

export default function DraftForm({ tenantId, onSaved }: { tenantId: string; onSaved: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [paths, setPaths] = useState<string[]>([]);
  // One intent per content: an unchanged retry is the same request.
  const [intentId, setIntentId] = useState(newIntentId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // FR-049: the write needs a fresh PLATFORM_TENANT_LIFECYCLE step-up.
  const { runWithStepUp } = useStepUp();

  const set = (name: keyof typeof EMPTY, value: string) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    setIntentId(newIntentId());
  };
  const toggle = (path: string) => {
    setPaths((prev) => (prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]));
    setIntentId(newIntentId());
  };

  const valid =
    DAY_FIELDS.every(({ name }) => /^\d{1,9}$/.test(values[name])) &&
    values.source.trim().length > 0 &&
    values.reason.trim().length >= 3;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    try {
      const body = {
        notice_period_days: Number(values.notice),
        appeal_period_days: Number(values.appeal),
        reactivation_window_days: Number(values.reactivation),
        retained_paths: paths,
        source_ref: values.source.trim(),
        reason: values.reason.trim(),
        ...(values.from ? { effective_from: new Date(values.from).toISOString() } : {}),
        ...(values.to ? { valid_to: new Date(values.to).toISOString() } : {}),
      };
      await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () => saveDraft(tenantId, body, intentId));
      setValues(EMPTY);
      setPaths([]);
      setIntentId(newIntentId());
      onSaved();
    } catch (err) {
      setError(mutationErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={(event: FormEvent<HTMLFormElement>) => { void submit(event); }}
      sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6" component="h2">Draft a new policy</Typography>
      {error && <Alert severity="error" role="alert">{error}</Alert>}
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        {DAY_FIELDS.map(({ name, label }) => (
          <TextField key={name} required type="number" label={label} value={values[name]}
            slotProps={{ htmlInput: { min: 0, step: 1 } }} onChange={(e) => set(name, e.target.value)} />
        ))}
      </Box>
      <Box component="fieldset" sx={{ border: 0, p: 0, m: 0 }}>
        <FormLabel component="legend">Paths that stay open after cancellation</FormLabel>
        <FormGroup row>
          {Object.entries(RETAINED_PATHS).map(([path, label]) => (
            <FormControlLabel key={path} label={label} sx={{ minHeight: 48 }}
              control={<Checkbox checked={paths.includes(path)} onChange={() => toggle(path)} />} />
          ))}
        </FormGroup>
      </Box>
      <TextField required label="Source reference" value={values.source}
        slotProps={{ htmlInput: { maxLength: 200 } }} onChange={(e) => set('source', e.target.value)} />
      <TextField required multiline minRows={2} label="Reason" value={values.reason}
        helperText="At least 3 characters" slotProps={{ htmlInput: { maxLength: 500 } }}
        onChange={(e) => set('reason', e.target.value)} />
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <TextField type="datetime-local" label="In force from (optional)" value={values.from}
          slotProps={{ inputLabel: { shrink: true } }} onChange={(e) => set('from', e.target.value)} />
        <TextField type="datetime-local" label="Ends (optional)" value={values.to}
          slotProps={{ inputLabel: { shrink: true } }} onChange={(e) => set('to', e.target.value)} />
      </Box>
      <Button type="submit" variant="contained" disabled={!valid || saving} sx={{ alignSelf: 'flex-start', minHeight: 48 }}>
        Save draft
      </Button>
    </Box>
  );
}
