import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { INSTITUTION_TYPES, INSTITUTION_TYPE_LABELS } from '@/pages/organization/institutions/institutionsApi';
import type { PracticeSchoolInput } from '@/lib/api/self-signup/practice-person-client';

/** One intent key per mounted form: a retry after a lost reply stays the same request. */
export function PracticeSchoolForm({ busy, onSubmit, price }: {
  busy: boolean;
  /** Shown under the country field, for the country typed there. */
  price?: (country: string) => ReactNode;
  onSubmit: (input: PracticeSchoolInput, intent: string) => void;
}) {
  const intent = useRef(crypto.randomUUID());
  const [country, setCountry] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const text = (name: string) => String(fields.get(name) ?? '');
    const type = INSTITUTION_TYPES.find((value) => value === text('institution_type'));
    if (!type) return;
    onSubmit({
      name: text('name'),
      country_code: text('country_code').toUpperCase(),
      institution_type: type,
      topology: text('topology') === 'group' ? 'group' : 'standalone',
      expected_student_count: Number(text('expected_student_count')),
      password: text('password'),
    }, intent.current);
  }
  return <form onSubmit={submit}>
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">Add your school</Typography>
      <TextField name="name" label="School name" disabled={busy} required />
      <TextField name="country_code" label="Country code (two letters)" inputProps={{ maxLength: 2, pattern: '[A-Za-z]{2}' }} disabled={busy} onChange={(event) => setCountry(event.target.value)} required />
      {price?.(country)}
      <TextField name="institution_type" label="Institution type" select defaultValue="PRIMARY" disabled={busy}>
        {INSTITUTION_TYPES.map((value) => <MenuItem key={value} value={value}>{INSTITUTION_TYPE_LABELS[value]}</MenuItem>)}
      </TextField>
      <TextField name="topology" label="Structure" select defaultValue="standalone" disabled={busy}>
        <MenuItem value="standalone">One school</MenuItem>
        <MenuItem value="group">Part of a group</MenuItem>
      </TextField>
      <TextField name="expected_student_count" label="Expected students" type="number" inputProps={{ min: 0, step: 1 }} disabled={busy} required />
      <TextField name="password" label="Account password" type="password" autoComplete="current-password" helperText="Entered again to start your school session. No payment details are needed." disabled={busy} required />
      <Button type="submit" variant="contained" disabled={busy}>Open school</Button>
    </Stack>
  </form>;
}
