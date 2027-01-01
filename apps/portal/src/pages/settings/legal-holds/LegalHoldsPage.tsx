/**
 * Feature 24 LH-1 (J128): the holds of the acting school, for the people the
 * school named. One person places a hold with a reason, another publishes it,
 * and a person who did not place it lifts it. Online only.
 */
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Container, Paper, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import LiftHoldForm from './LiftHoldForm';
import PlaceHoldForm from './PlaceHoldForm';
import { holdDrafts, holdError, holds, newestPerPerson, people } from './legalHoldsApi';
import { useHoldSubmit } from './useHoldSubmit';

function SchoolHolds({ organizationId, me }: { organizationId: string; me?: string }) {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [message, setMessage] = useState('');
  const [lifting, setLifting] = useState<string>();
  const drafts = useQuery({
    queryKey: ['legal-hold-drafts', organizationId], queryFn: () => holdDrafts(organizationId), enabled: online });
  const list = useQuery({
    queryKey: ['legal-holds', organizationId], queryFn: () => holds(organizationId), enabled: online });
  // Names for the rows: the first page of each pick list.
  const names = useQuery({
    queryKey: ['legal-hold-names', organizationId],
    queryFn: async () => new Map((await Promise.all([
      people(organizationId, 'learner'), people(organizationId, 'staff'),
    ])).flatMap(page => page.data).map(person => [person.subject_ref, person.name])),
    enabled: online,
  });
  const named = (ref: string) => names.data?.get(ref) ?? `Person ${ref.slice(0, 8)}`;
  const saved = (text: string) => {
    setMessage(text);
    setLifting(undefined);
    void queryClient.invalidateQueries({ queryKey: ['legal-hold-drafts', organizationId] });
    void queryClient.invalidateQueries({ queryKey: ['legal-holds', organizationId] });
  };
  const publishing = useHoldSubmit(saved);
  const failed = drafts.error ?? list.error;
  const inForce = list.data?.filter(hold => hold.in_force) ?? [];

  return <Stack spacing={3}>
    {!online && <Alert severity="warning">Connect to the internet to work with holds. Nothing is queued.</Alert>}
    {message && <Alert severity="success" onClose={() => setMessage('')}>{message}</Alert>}
    {failed && <Alert severity="error" action={<Button onClick={() => { void drafts.refetch(); void list.refetch(); }}>Try again</Button>}>
      {holdError(failed, 'Could not load the holds.')}
    </Alert>}
    <PlaceHoldForm organizationId={organizationId} online={online} saved={saved} />
    <Stack component="section" spacing={2} aria-label="Holds awaiting publication">
      <Typography variant="h5" component="h2">Saved holds, newest per person</Typography>
      {publishing.error && <Alert severity="error">{publishing.error}</Alert>}
      {drafts.data && !drafts.data.length && <Typography role="status">Nothing is awaiting publication.</Typography>}
      {newestPerPerson(drafts.data ?? []).map(draft => <Paper key={draft.id} variant="outlined" sx={{ p: 2, overflowWrap: 'anywhere' }}>
        <Typography>{named(draft.subject_ref)} · {draft.ground}</Typography>
        <Typography>Authority: {draft.authority}</Typography>
        <Typography>Reason: {draft.reason}</Typography>
        {draft.drafted_by === me
          ? <Typography>You drafted this. Another named person publishes it.</Typography>
          : <Button disabled={!online || publishing.saving} onClick={() => void publishing.submit(
            [organizationId, draft.id],
            intent => ({ publish: draft.id, organizationId, intent }), 'Hold published. It is now in force.')}>
            Publish hold
          </Button>}
      </Paper>)}
    </Stack>
    <Stack component="section" spacing={2} aria-label="Holds in force">
      <Typography variant="h5" component="h2">Holds in force</Typography>
      <Typography>A hold stops deletion and export-and-delete. It never stops reading.</Typography>
      {list.data && !inForce.length && <Typography role="status">No hold is in force.</Typography>}
      {inForce.map(hold => <Paper key={hold.id} variant="outlined" sx={{ p: 2, overflowWrap: 'anywhere' }}>
        <Typography>{named(hold.subject_ref)} · {hold.ground}</Typography>
        <Typography>Authority: {hold.authority}</Typography>
        {hold.expires_at && <Typography>Ends {new Date(hold.expires_at).toLocaleString()}</Typography>}
        {hold.placed_by === me
          ? <Typography>You placed this. Another named person lifts it.</Typography>
          : lifting === hold.id
            ? <LiftHoldForm organizationId={organizationId} holdId={hold.id} online={online}
              saved={saved} close={() => setLifting(undefined)} />
            : <Button onClick={() => setLifting(hold.id)}>Lift</Button>}
      </Paper>)}
    </Stack>
  </Stack>;
}

export default function LegalHoldsPage() {
  const { user, getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return <Container component="main" aria-labelledby="legal-holds-title" maxWidth="md" sx={{ py: 3 }}>
    <Typography id="legal-holds-title" variant="h4" component="h1" gutterBottom>Legal holds</Typography>
    {organizationId
      // Keyed by school: nothing of another school's list or form is kept.
      ? <SchoolHolds key={organizationId} organizationId={organizationId} me={user?.id} />
      : <Alert severity="info">Choose a school to see its holds.</Alert>}
  </Container>;
}
