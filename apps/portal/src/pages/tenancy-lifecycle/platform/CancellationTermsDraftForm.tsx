import { useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import TextField from '@mui/material/TextField';
import { useStepUp } from '@/components/web-session/useStepUp';
import { mutationErrorMessage, postIntent } from './platform-lifecycle-shared';

const PATHS = ['security', 'rights', 'billing_dispute', 'export', 'reconciliation', 'recovery', 'safety'];
const PERIODS = [
  ['notice_period_days', 'Notice period (days)', 365],
  ['appeal_period_days', 'Appeal period (days)', 365],
  ['reactivation_window_days', 'Export and reactivation window (days)', 3650],
] as const;

interface Props {
  path: string;
  disabled: boolean;
  onSaved: () => void;
  onFailed: (text: string) => void;
}

export default function CancellationTermsDraftForm({ path, disabled, onSaved, onFailed }: Props) {
  const { runWithStepUp } = useStepUp();
  // The notice preset is a suggestion the drafter can change; at least one day.
  const [days, setDays] = useState<Record<string, string>>({ notice_period_days: '30' });
  const [kept, setKept] = useState<string[]>([]);
  const [source, setSource] = useState('');
  const [from, setFrom] = useState('');
  const [intent, setIntent] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const whole = (name: string, max: number) =>
    /^\d+$/.test(days[name] ?? '') && Number(days[name]) <= max &&
    (name !== 'notice_period_days' || Number(days[name]) >= 1);
  const ready = PERIODS.every(([name, , max]) => whole(name, max)) && source.trim().length >= 3 && from !== '';

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    try {
      await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () =>
        postIntent(path, {
          ...Object.fromEntries(PERIODS.map(([name]) => [name, Number(days[name])])),
          retained_paths: kept,
          source_ref: source.trim(),
          effective_from: new Date(from).toISOString(),
        }, intent),
      );
      setIntent(crypto.randomUUID());
      onSaved();
    } catch (error) {
      onFailed(mutationErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  // A changed value is a new request.
  const edited = () => setIntent(crypto.randomUUID());

  return (
    <Box component="form" onSubmit={(event) => { void save(event); }} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {PERIODS.map(([name, label, max]) => (
        <TextField
          key={name}
          label={label}
          inputMode="numeric"
          value={days[name] ?? ''}
          error={(days[name] ?? '') !== '' && !whole(name, max)}
          helperText={`Whole number from ${name === 'notice_period_days' ? 1 : 0} to ${max}`}
          onChange={(event) => { setDays({ ...days, [name]: event.target.value }); edited(); }}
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
                  edited();
                }}
              />
            }
          />
        ))}
      </FormGroup>
      <TextField label="Source of these terms" value={source} onChange={(e) => { setSource(e.target.value); edited(); }} />
      <TextField
        label="Effective from"
        type="datetime-local"
        InputLabelProps={{ shrink: true }}
        value={from}
        onChange={(e) => { setFrom(e.target.value); edited(); }}
      />
      <Button type="submit" variant="outlined" disabled={disabled || busy || !ready}>Save draft</Button>
    </Box>
  );
}
