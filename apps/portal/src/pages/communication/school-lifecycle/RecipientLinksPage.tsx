/** Feature 09 (J009, FR-015): learner and guardian are picked from records; no id is typed. */
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Container, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { RECIPIENT_LINK_PURPOSES, establishRecipientLink, type RecipientLinkPurpose } from '@/lib/api/communication/recipient-links';
import { fetchGuardiansByStudent } from '@/lib/api/guardians/core';
import { fetchStudents } from '@/lib/api/students/list';
import { useSchoolWrite } from './useSchoolWrite';

export default function RecipientLinksPage() {
  const [search, setSearch] = useState('');
  const [learner, setLearner] = useState('');
  const [guardian, setGuardian] = useState('');
  const [purpose, setPurpose] = useState<RecipientLinkPurpose>('guardian_messaging');
  const [from, setFrom] = useState('');
  const write = useSchoolWrite(['recipient-links']);
  const learners = useQuery({
    queryKey: ['recipient-link-learners', search],
    queryFn: () => fetchStudents({ limit: 100, ...(search.trim() ? { search: search.trim() } : {}) }),
    retry: false,
  });
  const guardians = useQuery({
    queryKey: ['recipient-link-guardians', learner],
    queryFn: () => fetchGuardiansByStudent(learner), enabled: Boolean(learner), retry: false,
  });
  const failed = learners.isError || guardians.isError;
  const complete = Boolean(learner && guardian && from);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!complete) return;
    void write.run((intentId) => establishRecipientLink({
      intent_id: intentId, learner_ref: learner, person_ref: guardian, purpose,
      effective_from: new Date(from).toISOString(),
    }), 'Recipient link established.');
  }

  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Stack component="form" spacing={2} onSubmit={submit} aria-label="Establish a recipient link">
        <Typography variant="h5" component="h1">Recipient links</Typography>
        <Typography>A link lets the school include this person, for this learner and purpose, in an audience.</Typography>
        {write.message && <Alert severity={write.message.ok ? 'success' : 'error'} role="alert">{write.message.text}</Alert>}
        {failed && (
          <Alert severity="error" role="alert" action={
            <Button sx={{ minHeight: 48 }} onClick={() => { void learners.refetch(); if (learner) void guardians.refetch(); }}>Retry</Button>}>
            Could not load. Try again.
          </Alert>
        )}
        <TextField label="Search learners" value={search}
          onChange={(event) => { write.changed(); setSearch(event.target.value); setLearner(''); setGuardian(''); }} />
        {learners.isPending && <Typography role="status">Loading…</Typography>}
        {learners.data && !learners.data.students.length && <Typography>No learner matches.</Typography>}
        {learners.data && learners.data.total > learners.data.students.length && (
          <Typography>Showing {learners.data.students.length} of {learners.data.total} learners. Search to narrow the list.</Typography>
        )}
        <TextField select required label="Learner" value={learner}
          onChange={(event) => { write.changed(); setLearner(event.target.value); setGuardian(''); }}>
          {(learners.data?.students ?? []).map((item) => (
            <MenuItem key={item.id} value={item.id}>{`${item.first_name} ${item.last_name} (${item.admission_number})`}</MenuItem>
          ))}
        </TextField>
        {guardians.data && !guardians.data.length && <Typography>This learner has no guardian on record.</Typography>}
        <TextField select required label="Guardian or payer" value={guardian} disabled={!guardians.data?.length}
          onChange={(event) => { write.changed(); setGuardian(event.target.value); }}>
          {(guardians.data ?? []).map((item) => (
            <MenuItem key={item.id} value={item.id}>{`${item.first_name} ${item.last_name}`}</MenuItem>
          ))}
        </TextField>
        <TextField select label="Purpose" value={purpose}
          onChange={(event) => { write.changed(); setPurpose(event.target.value as RecipientLinkPurpose); }}>
          {RECIPIENT_LINK_PURPOSES.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
        </TextField>
        <TextField required type="datetime-local" label="In effect from" value={from}
          onChange={(event) => { write.changed(); setFrom(event.target.value); }} slotProps={{ inputLabel: { shrink: true } }} />
        <Button type="submit" variant="contained" sx={{ minHeight: 48 }} disabled={write.busy || !complete}>Establish link</Button>
      </Stack>
    </Container>
  );
}
