import { useState, type FormEvent } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Alert, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { holdError, people, type HoldContent, type PersonKind } from './legalHoldsApi';
import { useHoldSubmit } from './useHoldSubmit';

const EMPTY = { subject_ref: '', ground: '', authority: '', expires: '', reason: '' };
interface Props { organizationId: string; online: boolean; saved: (message: string) => void }

/** The person is picked from the school's paged list; nothing is typed. */
export default function PlaceHoldForm({ organizationId, online, saved }: Props) {
  const [kind, setKind] = useState<PersonKind>('learner');
  const [form, setForm] = useState(EMPTY);
  const { submit, saving, error, setError, unconfirmed } = useHoldSubmit(saved);
  const markSaved = useUnsavedDraft(form, saving || unconfirmed);
  const list = useInfiniteQuery({
    queryKey: ['legal-hold-people', organizationId, kind],
    queryFn: ({ pageParam }) => people(organizationId, kind, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: last => last.next_cursor ?? undefined,
    enabled: online,
  });
  const options = list.data?.pages.flatMap(page => page.data) ?? [];

  async function send(event: FormEvent) {
    event.preventDefault();
    if (!online) return;
    const expires = form.expires ? new Date(form.expires) : undefined;
    const content: HoldContent = {
      organization_id: organizationId,
      subject_ref: form.subject_ref,
      ground: form.ground.trim(),
      authority: form.authority.trim(),
      reason: form.reason.trim(),
      ...(expires && Number.isFinite(expires.getTime()) && { expires_at: expires.toISOString() }),
    };
    if (!Object.values(content).every(Boolean)) {
      setError('Pick a person and give the ground, the authority and the reason.');
      return;
    }
    if (await submit(content, intent => ({ draft: content, intent }),
      'Saved. Another named person must publish it before it takes effect.')) {
      markSaved(form);
    }
  }

  const field = (key: 'ground' | 'authority' | 'reason', label: string, maxLength: number) => (
    <TextField required label={label} value={form[key]} disabled={saving}
      slotProps={{ htmlInput: { maxLength } }}
      onChange={event => setForm({ ...form, [key]: event.target.value })} />
  );

  return <Paper variant="outlined" sx={{ p: 2 }}>
    <Stack component="form" spacing={2} noValidate aria-label="Place a hold"
      onSubmit={event => { void send(event); }}>
      <Typography variant="h6" component="h2">Place a hold</Typography>
      <TextField select label="Who is held" value={kind} disabled={saving}
        onChange={event => { setKind(event.target.value as PersonKind); setForm({ ...form, subject_ref: '' }); }}>
        <MenuItem value="learner">A learner</MenuItem>
        <MenuItem value="staff">A staff member</MenuItem>
      </TextField>
      <TextField select required label="Person" value={form.subject_ref} disabled={saving || !options.length}
        onChange={event => setForm({ ...form, subject_ref: event.target.value })}>
        {options.map(person => <MenuItem key={person.subject_ref} value={person.subject_ref}>{person.name}</MenuItem>)}
      </TextField>
      {list.isError && <Alert severity="error">{holdError(list.error, 'Could not load the people.')}</Alert>}
      {list.hasNextPage && <Button onClick={() => void list.fetchNextPage()}>Load more people</Button>}
      {field('ground', 'Ground', 200)}
      {field('authority', 'Authority that asked for the hold', 200)}
      <TextField label="Ends (only if the authority states it)" type="datetime-local" value={form.expires}
        disabled={saving} slotProps={{ inputLabel: { shrink: true } }}
        onChange={event => setForm({ ...form, expires: event.target.value })} />
      {field('reason', 'Reason', 500)}
      {error && <Alert severity="error">{error}</Alert>}
      <Button type="submit" variant="contained" disabled={!online || saving} sx={{ alignSelf: 'flex-start' }}>
        {saving ? 'Saving…' : 'Save hold for publication'}
      </Button>
    </Stack>
  </Paper>;
}
