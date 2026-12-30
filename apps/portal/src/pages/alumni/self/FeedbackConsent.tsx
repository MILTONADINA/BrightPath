import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { alumniErrorCode } from '@/lib/api/alumni-onboarding';
import {
  chooseFeedbackGrant,
  listOwnRegistrations,
  readFeedbackGrant,
  type OwnRegistration,
} from '@/lib/api/alumni-self';
import { FailureAlert } from '../FailureAlert';
import { WRITE_FAILED } from '../readError.helpers';
import { useOwnWrite } from './useOwnWrite';

const NO_GRANT = 'ALUMNI.FEEDBACK.GRANT_MISSING';

function GrantForm({ organizationId, registration }: {
  organizationId: string;
  registration: OwnRegistration;
}) {
  const { event_id: eventId, participant_id: participantId } = registration;
  const [audience, setAudience] = useState('STAFF');
  const current = useQuery({
    queryKey: ['alumni', 'feedback-grant', organizationId, participantId],
    queryFn: () => readFeedbackGrant(eventId, organizationId, participantId),
    retry: false,
  });
  const write = useOwnWrite(() => void current.refetch());
  if (current.isLoading) return <CircularProgress aria-label="Loading your consent" />;
  const code = current.error ? alumniErrorCode(current.error) ?? '' : '';
  // "No grant yet" is a coded refusal; any other failure is unavailable, not "none".
  const none = code === NO_GRANT;
  if (current.error && !none) return <FailureAlert error={current.error} onRetry={() => void current.refetch()} />;
  const granted = !current.error && current.data ? current.data : null;
  const choose = (give: boolean) => write.run((id) => chooseFeedbackGrant(eventId, {
    organization_id: organizationId,
    participant_id: participantId,
    audience: give ? audience : granted?.audience ?? audience,
    granted: give,
    expectedVersion: granted?.version ?? 0,
    reason: give ? 'Participant gave feedback consent' : 'Participant withdrew feedback consent',
  }, id));
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Alert severity="info" role="status">
        {granted ? `Feedback consent given. Readable by: ${granted.audience}.` : 'No feedback consent is in force.'}
      </Alert>
      <TextField select label="Who may read my feedback" value={audience} sx={{ maxWidth: 320 }}
        onChange={(e) => setAudience(e.target.value)}>
        <MenuItem value="STAFF">School staff</MenuItem>
        <MenuItem value="SAME_SCHOOL_ALUMNI">Alumni of this school</MenuItem>
      </TextField>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
        <Button variant="contained" sx={{ minHeight: 48 }} disabled={write.busy} onClick={() => void choose(true)}>
          Give consent
        </Button>
        {granted && (
          <Button color="warning" sx={{ minHeight: 48 }} disabled={write.busy} onClick={() => void choose(false)}>
            Withdraw consent
          </Button>
        )}
      </Box>
      {write.error != null && <FailureAlert error={write.error} fallback={WRITE_FAILED} />}
    </Box>
  );
}

/** J176: the event is picked from the graduate's own registrations. */
export function FeedbackConsent() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId?.() ?? null;
  const [chosen, setChosen] = useState('');
  const list = useQuery({
    queryKey: ['alumni', 'own-registrations', organizationId],
    queryFn: () => listOwnRegistrations(organizationId as string),
    enabled: !!organizationId,
    retry: false,
  });
  const registration = list.data?.find((r) => r.participant_id === chosen);
  return (
    <Box component="section" aria-label="Event feedback consent" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">Feedback after an event</Typography>
      {!organizationId && <Alert severity="info" role="status">Choose a school first.</Alert>}
      {list.isLoading && <CircularProgress aria-label="Loading your events" />}
      {list.error && <FailureAlert error={list.error} onRetry={() => void list.refetch()} />}
      {list.data && list.data.length === 0 && <Typography>You have no event registrations.</Typography>}
      {list.data && list.data.length > 0 && (
        <TextField select label="My event" value={chosen} sx={{ maxWidth: 420 }}
          onChange={(e) => setChosen(e.target.value)}>
          {list.data.map((r) => (
            <MenuItem key={r.participant_id} value={r.participant_id}>{r.event_name} ({r.event_date})</MenuItem>
          ))}
        </TextField>
      )}
      {organizationId && registration && (
        <GrantForm key={registration.participant_id} organizationId={organizationId} registration={registration} />
      )}
    </Box>
  );
}
