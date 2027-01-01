import { useRef } from 'react';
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
  // One check time per row: ticking, unticking and ticking again, or undoing,
  // gives back the same content and so the same intent.
  const before = useRef(entry.link_checked_at);
  const first = useRef<string>();
  const original = useRef(entry.link_status);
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
      (on) => {
        const next = on ? 'available' : 'unavailable';
        const undone = next === original.current;
        if (!undone) first.current ??= new Date().toISOString();
        return { link_status: next, link_checked_at: undone ? before.current : first.current };
      })}
    {onRemove && <Button onClick={onRemove}>Remove resource {number}</Button>}
  </Stack>;
}
