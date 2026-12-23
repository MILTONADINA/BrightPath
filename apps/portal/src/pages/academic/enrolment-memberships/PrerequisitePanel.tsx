/**
 * BP-ENROLMENT-CREATE-001 (feature 96 FR-014): authorize one prerequisite record
 * for one learner against the school's published policy. The server authorizes;
 * the screen shows its answer.
 */
import { useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { PrerequisiteBody, PrerequisiteRecord } from '@/lib/api/enrolment-memberships/writes';
import { ENROLMENT_PATHS } from '@/lib/api/enrolment-memberships/operations';
import type { Choice } from '@/lib/api/enrolment-memberships/reads';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { LearnerField } from './LearnerField';
import { UUID } from './ChoiceField';
import { FailureNotice, NotAvailable } from './EnrolmentNotices';
import { useEnrolmentWrite } from './useEnrolmentWrite';

/** The DTO's own rule. */
const KIND = /^[A-Z][A-Z0-9_]{0,63}$/;

interface Props {
  organizationId: string;
  onAuthorized: (record: PrerequisiteRecord, learner: Choice) => void;
}

export function PrerequisitePanel({ organizationId, onAuthorized }: Props) {
  const online = useOnlineStatus();
  const [learner, setLearner] = useState<Choice | null>(null);
  const [kind, setKind] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const write = useEnrolmentWrite<Omit<PrerequisiteBody, 'intent_id'>, PrerequisiteRecord>(
    ENROLMENT_PATHS.authorizePrerequisite,
    (record) => {
      if (learner) onAuthorized(record, learner);
      setLearner(null);
      setKind('');
      setShowErrors(false);
    },
  );
  useUnsavedInputGuard(learner !== null || kind !== '', `${learner?.id ?? ''}|${kind}`);
  const kindInvalid = (showErrors || kind !== '') && !KIND.test(kind);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShowErrors(true);
    if (!online || write.pending || !learner || !UUID.test(learner.id) || !KIND.test(kind)) return;
    write.submit({ organization_id: organizationId, learner_id: learner.id, prerequisite_kind: kind });
  };

  return (
    <Box component="section" aria-labelledby="enrolment-prerequisite-title">
      <Stack component="form" spacing={2} noValidate onSubmit={submit}>
        <Typography id="enrolment-prerequisite-title" variant="h6" component="h2">
          Authorize a prerequisite
        </Typography>
        {!online ? <Alert severity="warning">You are offline. Nothing is sent or queued.</Alert> : null}
        {write.failure?.kind === 'unavailable' ? (
          <NotAvailable />
        ) : (
          <>
            <LearnerField
              organizationId={organizationId}
              value={learner}
              onChange={setLearner}
              showError={showErrors}
              disabled={write.pending}
            />
            <TextField
              label="Prerequisite kind"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
              error={kindInvalid}
              helperText={
                kindInvalid
                  ? 'Use capital letters, digits and underscores, starting with a letter.'
                  : "A kind named in the school's published policy, for example ACCEPTED_OFFER."
              }
              disabled={write.pending}
            />
            {write.failure ? <FailureNotice failure={write.failure} onStartNew={write.startNewRequest} /> : null}
            {write.result ? (
              <Alert severity="success" role="status">
                {`Prerequisite authorized. Record id ${write.result.id}.`}
              </Alert>
            ) : null}
            <Button type="submit" variant="contained" disabled={!online || write.pending}>
              {write.pending ? 'Authorizing' : 'Authorize prerequisite'}
            </Button>
          </>
        )}
      </Stack>
    </Box>
  );
}
