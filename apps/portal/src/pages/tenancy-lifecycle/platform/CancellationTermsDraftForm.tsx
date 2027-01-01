import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import TextField from '@mui/material/TextField';
import { mutationErrorMessage, postIntent } from './platform-lifecycle-shared';
import type { useContentIntent } from '../useContentIntent';

const PATHS = ['security', 'rights', 'billing_dispute', 'export', 'reconciliation', 'recovery', 'safety'];
const PERIODS = [
  ['notice_period_days', 'Notice period (days)', 365],
  ['appeal_period_days', 'Appeal period (days)', 365],
  ['reactivation_window_days', 'Export and reactivation window (days)', 3650],
] as const;

interface Props {
  path: string;
  /** Kept by the page, so one content keeps its intent for each school. */
  intents: ReturnType<typeof useContentIntent>;
  disabled: boolean;
  onSaved: () => void;
  onFailed: (text: string) => void;
}

export default function CancellationTermsDraftForm({ path, intents, disabled, onSaved, onFailed }: Props) {
  const [days, setDays] = useState<Record<string, string>>({});
  const [kept, setKept] = useState<string[]>([]);
  const [source, setSource] = useState('');
  const [from, setFrom] = useState('');
  const [busy, setBusy] = useState(false);
  const whole = (name: string, max: number) =>
    /^\d+$/.test(days[name] ?? '') && Number(days[name]) <= max;
  const ready = PERIODS.every(([name, , max]) => whole(name, max)) && source.trim().length >= 3 && from !== '';

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    try {
      const body = {
        ...Object.fromEntries(PERIODS.map(([name]) => [name, Number(days[name])])),
        // Ticking a box again is the same content.
        retained_paths: PATHS.filter((item) => kept.includes(item)),
        source_ref: source.trim(),
        effective_from: new Date(from).toISOString(),
      };
      await postIntent(path, body, intents.intentFor({ path, ...body }));
      intents.done({ path, ...body });
      onSaved();
    } catch (error) {
      onFailed(mutationErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="form" onSubmit={(event: FormEvent) => { void save(event); }} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {PERIODS.map(([name, label, max]) => (
        <TextField
          key={name}
          label={label}
          inputMode="numeric"
          value={days[name] ?? ''}
          error={(days[name] ?? '') !== '' && !whole(name, max)}
          helperText={`Whole number from 0 to ${max}`}
          onChange={(event) => { setDays({ ...days, [name]: event.target.value }); }}
        />
      ))}
      <FormGroup>
        <FormLabel component="legend">Paths kept after cancellation</FormLabel>
        {PATHS.map((path_) => (
          <FormControlLabel
            key={path_}
            label={path_.replace('_', ' ')}
            control={
              <Checkbox
                checked={kept.includes(path_)}
                onChange={(_, checked) => {
                  setKept(checked ? [...kept, path_] : kept.filter((item) => item !== path_));
                }}
              />
            }
          />
        ))}
      </FormGroup>
      <TextField label="Source of these terms" value={source} onChange={(e) => setSource(e.target.value)} />
      <TextField
        label="Effective from"
        type="datetime-local"
        InputLabelProps={{ shrink: true }}
        value={from}
        onChange={(e) => setFrom(e.target.value)}
      />
      <Button type="submit" variant="outlined" disabled={disabled || busy || !ready}>Save draft</Button>
    </Box>
  );
}
