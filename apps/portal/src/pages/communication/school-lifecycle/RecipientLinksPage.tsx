/** Feature 09 (J009, FR-015): learner and guardian are picked from records; no id is typed. */
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Container, MenuItem, Stack, TextField, Typography } from '@mui/material';
import {
  RECIPIENT_LINK_PURPOSES,
  establishRecipientLink,
  fetchRecipientGuardians,
  fetchRecipientLearners,
  type RecipientLinkPurpose,
} from '@/lib/api/communication/recipient-links';
import { isReleaseDisabled } from '@/lib/api/communication/school-lifecycle';
import { useAuth } from '@/contexts/AuthContext';
import { RecipientLinkList } from './RecipientLinkList';
import { useSchoolWrite } from './useSchoolWrite';

export default function RecipientLinksPage() {
  const organizationId = useAuth().getCurrentOrganizationId();
  if (!organizationId)
    return <Alert severity="warning">Your account has no school selected.</Alert>;
  // Keyed by school: no pick, cursor or intent of one school reaches another.
  return <SchoolLinks key={organizationId} organizationId={organizationId} />;
}

function SchoolLinks({ organizationId }: { organizationId: string }) {
  const [search, setSearch] = useState('');
  const [learner, setLearner] = useState('');
  const [guardian, setGuardian] = useState('');
  const [purpose, setPurpose] = useState<RecipientLinkPurpose>('guardian_messaging');
  const [from, setFrom] = useState('');
  const write = useSchoolWrite(['recipient-links']);
  const learners = useQuery({
    queryKey: ['recipient-link-learners', organizationId, search],
    queryFn: () => fetchRecipientLearners(organizationId, search.trim()),
    retry: false,
  });
  const guardians = useQuery({
    queryKey: ['recipient-link-guardians', learner],
    queryFn: () => fetchRecipientGuardians(learner),
    enabled: Boolean(learner),
    retry: false,
  });
  const failed = learners.isError || guardians.isError;
  const complete = Boolean(learner && guardian && from);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!complete) return;
    const values = {
      organization_id: organizationId,
      learner_ref: learner,
      person_ref: guardian,
      purpose,
      effective_from: new Date(from).toISOString(),
    };
    void write.run(
      (intentId) => establishRecipientLink({ intent_id: intentId, ...values }),
      'Recipient link established.',
      JSON.stringify(values)
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Stack component="form" spacing={2} onSubmit={submit} aria-label="Establish a recipient link">
        <Typography variant="h5" component="h1">
          Recipient links
        </Typography>
        <Typography>
          A link lets the school include this person, for this learner and purpose, in an audience.
        </Typography>
        {write.message && (
          <Alert severity={write.message.ok ? 'success' : 'error'} role="alert">
            {write.message.text}
          </Alert>
        )}
        {failed && (
          <Alert
            severity="error"
            role="alert"
            action={
              <Button
                sx={{ minHeight: 48 }}
                onClick={() => {
                  void learners.refetch();
                  if (learner) void guardians.refetch();
                }}
              >
                Retry
              </Button>
            }
          >
            {isReleaseDisabled(learners.error ?? guardians.error)
              ? 'This is not available in your school’s release.'
              : 'Could not load. Try again.'}
          </Alert>
        )}
        <TextField
          label="Search learners"
          value={search}
          onChange={(event) => {
            write.changed();
            setSearch(event.target.value);
            setLearner('');
            setGuardian('');
          }}
        />
        {learners.isPending && <Typography role="status">Loading…</Typography>}
        {learners.data && !learners.data.items.length && (
          <Typography>No learner matches.</Typography>
        )}
        {learners.data && learners.data.total > learners.data.items.length && (
          <Typography>
            Showing {learners.data.items.length} of {learners.data.total} learners. Search to narrow
            the list.
          </Typography>
        )}
        <TextField
          select
          required
          label="Learner"
          value={learner}
          onChange={(event) => {
            write.changed();
            setLearner(event.target.value);
            setGuardian('');
          }}
        >
          {(learners.data?.items ?? []).map((item) => (
            <MenuItem
              key={item.id}
              value={item.id}
            >{`${item.name} (${item.admission_number})`}</MenuItem>
          ))}
        </TextField>
        {guardians.data && !guardians.data.length && (
          <Typography>This learner has no guardian who can be linked.</Typography>
        )}
        <TextField
          select
          required
          label="Guardian or payer"
          value={guardian}
          disabled={!guardians.data?.length}
          onChange={(event) => {
            write.changed();
            setGuardian(event.target.value);
          }}
        >
          {(guardians.data ?? []).map((item) => (
            <MenuItem key={item.id} value={item.id}>
              {item.name}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Purpose"
          value={purpose}
          onChange={(event) => {
            write.changed();
            setPurpose(event.target.value as RecipientLinkPurpose);
          }}
        >
          {RECIPIENT_LINK_PURPOSES.map((item) => (
            <MenuItem key={item.value} value={item.value}>
              {item.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          required
          type="datetime-local"
          label="In effect from"
          value={from}
          onChange={(event) => {
            write.changed();
            setFrom(event.target.value);
          }}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <Button
          type="submit"
          variant="contained"
          sx={{ minHeight: 48 }}
          disabled={write.busy || !complete}
        >
          Establish link
        </Button>
      </Stack>
      <RecipientLinkList organizationId={organizationId} />
    </Container>
  );
}
