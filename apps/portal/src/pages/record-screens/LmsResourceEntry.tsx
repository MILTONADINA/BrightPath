import { Button, Checkbox, FormControlLabel, Stack, TextField } from '@mui/material';
import type { Entry } from './lmsGovernance';

interface Props {
  entry: Entry;
  number: number;
  onChange: (next: Entry) => void;
  onRemove?: () => void;
}

/** One destination and what its author checked by hand; nothing is fetched. */
export default function LmsResourceEntry({ entry, number, onChange, onRemove }: Props) {
  const set = (patch: Partial<Entry>) => onChange({ ...entry, ...patch });
  const check = (label: string, on: boolean, patch: (checked: boolean) => Partial<Entry>) => (
    <FormControlLabel label={label}
      control={<Checkbox checked={on} onChange={(event) => set(patch(event.target.checked))} />} />
  );
  return <Stack spacing={1} component="fieldset" aria-label={`Resource ${number}`} sx={{ border: 0, p: 0, m: 0 }}>
    <TextField label={`Site ${number}`} value={entry.host ?? ''} inputProps={{ maxLength: 253 }}
      onChange={(event) => set({ host: event.target.value.trim() })} />
    <TextField label={`Path ${number}`} value={entry.path_prefix ?? ''} inputProps={{ maxLength: 500 }}
      onChange={(event) => set({ path_prefix: event.target.value.trim() })} />
    <TextField label={`Alternative address ${number} (optional)`} value={entry.alternative_url ?? ''} inputProps={{ maxLength: 1000 }}
      onChange={(event) => set({ alternative_url: event.target.value.trim() || null })} />
    {check('Suitable for the age group', entry.age_safety_status === 'approved',
      (on) => ({ age_safety_status: on ? 'approved' : 'unreviewed' }))}
    {check('Accessible', entry.accessibility_status === 'approved',
      (on) => ({ accessibility_status: on ? 'approved' : 'unreviewed' }))}
    {check('I opened the link and it works', entry.link_status === 'available',
      (on) => ({ link_status: on ? 'available' : 'unavailable', link_checked_at: new Date().toISOString() }))}
    {onRemove && <Button onClick={onRemove}>Remove resource {number}</Button>}
  </Stack>;
}
