/**
 * BP-ENROLMENT-CREATE-001 (feature 96 FR-013): enrol one learner in one published
 * class from one authorized prerequisite record. The server authorizes and
 * decides; nothing is queued.
 */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import type { Membership, MembershipBody } from '@/lib/api/enrolment-memberships/writes';
import { ENROLMENT_PATHS } from '@/lib/api/enrolment-memberships/operations';
import { listPublishedClasses, type Choice } from '@/lib/api/enrolment-memberships/reads';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { LearnerField } from './LearnerField';
import { ChoiceField, UUID } from './ChoiceField';
import { FailureNotice, NotAvailable } from './EnrolmentNotices';
import { useEnrolmentWrite } from './useEnrolmentWrite';
import { CLASS_LIST_CAPABILITIES, useListAdmission } from './useListAdmission';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A record just authorized on this screen, carried into the enrolment. */
export interface Handoff {
  organizationId: string;
  recordId: string;
  learner: Choice;
}

interface Props {
  organizationId: string;
  handoff: Handoff | null;
}

export function MembershipPanel({ organizationId, handoff }: Props) {
  const online = useOnlineStatus();
  const [learner, setLearner] = useState<Choice | null>(null);
  const [cohort, setCohort] = useState<Choice | null>(null);
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [recordId, setRecordId] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const classListAvailable = useListAdmission(CLASS_LIST_CAPABILITIES);
  const classes = useQuery({
    queryKey: ['enrolment-classes', organizationId],
    queryFn: listPublishedClasses,
    enabled: classListAvailable,
    retry: false,
  });
  /** A record was handed over since the last send: it is not part of what was sent. */
  const handedOver = useRef(false);
  const write = useEnrolmentWrite<Omit<MembershipBody, 'intent_id'>, Membership>(ENROLMENT_PATHS.createMembership, () => {
    setCohort(null);
    setEffectiveFrom('');
    setShowErrors(false);
    if (handedOver.current) return;
    setLearner(null);
    setRecordId('');
  });
  useEffect(() => {
    if (!handoff) return;
    handedOver.current = true;
    setLearner(handoff.learner);
    setRecordId(handoff.recordId);
  }, [handoff]);
  const inputKey = [learner?.id, cohort?.id, effectiveFrom, recordId].join('|');
  useUnsavedInputGuard(inputKey !== '|||', inputKey);

  const trimmedRecord = recordId.trim();
  const recordInvalid = (showErrors || trimmedRecord !== '') && !UUID.test(trimmedRecord);
  const dateInvalid = showErrors && !DATE.test(effectiveFrom);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShowErrors(true);
    if (!online || write.pending) return;
    if (!learner || !UUID.test(learner.id) || !cohort || !UUID.test(cohort.id)) return;
    if (!DATE.test(effectiveFrom) || !UUID.test(trimmedRecord)) return;
    handedOver.current = false;
    write.submit({
      organization_id: organizationId,
      learner_id: learner.id,
      cohort_version_id: cohort.id,
      effective_from: effectiveFrom,
      prerequisite_record_id: trimmedRecord,
    });
  };

  return (
    <Box component="section" aria-labelledby="enrolment-membership-title">
      <Stack component="form" spacing={2} noValidate onSubmit={submit}>
        <Typography id="enrolment-membership-title" variant="h6" component="h2">
          Enrol a learner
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
            <ChoiceField
              label="Class"
              typedLabel="Class version id"
              plural="classes"
              emptyText="No published class yet."
              chooseError="Choose a class."
              available={classListAvailable}
              query={classes}
              value={cohort}
              onChange={setCohort}
              showError={showErrors}
              disabled={write.pending}
            />
            <TextField
              label="Start date"
              type="date"
              value={effectiveFrom}
              onChange={(event) => setEffectiveFrom(event.target.value)}
              error={dateInvalid}
              helperText={dateInvalid ? 'Enter the start date.' : undefined}
              disabled={write.pending}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              label="Prerequisite record id"
              value={recordId}
              onChange={(event) => setRecordId(event.target.value)}
              error={recordInvalid}
              helperText={
                recordInvalid
                  ? 'Enter the record id of the authorization (a UUID).'
                  : 'Filled in after you authorize a prerequisite here.'
              }
              disabled={write.pending}
            />
            {write.failure ? <FailureNotice failure={write.failure} onStartNew={write.startNewRequest} /> : null}
            {write.result ? (
              <Alert severity="success" role="status">
                {`Learner enrolled. Membership ${write.result.id}, from ${write.result.effective_from}. The older Enrollments list does not show this record.`}
              </Alert>
            ) : null}
            <Button type="submit" variant="contained" disabled={!online || write.pending}>
              {write.pending ? 'Enrolling' : 'Enrol learner'}
            </Button>
          </>
        )}
      </Stack>
    </Box>
  );
}
