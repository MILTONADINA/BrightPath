/**
 * Authorizes one prerequisite for a picked learner and enrols that learner into
 * a published cohort (feature 31 FR-039). Every identifier comes from a list or
 * from the server's answer. While a write is unanswered the choices that would
 * change its request are held (FR-040).
 */
import { useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import type { CohortVersion } from '@/lib/api/academic-versions';
import { LearnerPicker, type PickedLearner } from './LearnerPicker';
import { useEnrolmentWrite } from './useEnrolmentWrite';
import { PREREQUISITE_UNUSABLE } from './enrolment-acts.strings';

const targetSx = { minBlockSize: 48 } as const;

/** Today in the person's own time zone, as YYYY-MM-DD. */
function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function EnrolLearnerForm({
  organizationId,
  cohorts,
  kinds,
  online,
}: {
  organizationId: string;
  cohorts: CohortVersion[];
  kinds: string[];
  online: boolean;
}) {
  const [learner, setLearner] = useState<PickedLearner | null>(null);
  const [kind, setKind] = useState('');
  const [cohortId, setCohortId] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(localToday);
  const [record, setRecord] = useState<{ id: string; learnerId: string; kind: string } | null>(null);
  const [notice, setNotice] = useState<{ severity: 'success' | 'error'; text: string } | null>(null);
  const authorizing = useEnrolmentWrite<{ id: string }>();
  const enrolling = useEnrolmentWrite<{ id: string }>();

  const onlyKind = kinds.length === 1 ? kinds[0] : '';
  const kindChosen = authorizing.state === 'unknown' || kinds.includes(kind) ? kind : onlyKind;
  const offered = kindChosen && !kinds.includes(kindChosen) ? [...kinds, kindChosen] : kinds;
  const authorized = record && record.learnerId === learner?.id && record.kind === kindChosen ? record : null;
  const held = authorizing.state !== 'idle' || enrolling.state !== 'idle';
  const open = cohorts.filter((cohort) => cohort.status === 'published');

  async function authorize() {
    if (!learner) return;
    setNotice(null);
    setKind(kindChosen);
    const result = await authorizing.send('/enrolment-prerequisites', {
      organization_id: organizationId,
      learner_id: learner.id,
      prerequisite_kind: kindChosen,
    });
    if (!result) return;
    if (result.saved === false) return setNotice({ severity: 'error', text: result.problem });
    setRecord({ id: result.data.id, learnerId: learner.id, kind: kindChosen });
    setNotice({ severity: 'success', text: `Prerequisite authorized for ${learner.first_name} ${learner.last_name}.` });
  }

  async function enrol() {
    const cohort = open.find((candidate) => candidate.id === cohortId);
    if (!learner || !authorized || !cohort) return;
    setNotice(null);
    const result = await enrolling.send('/enrolment-memberships', {
      organization_id: organizationId,
      learner_id: learner.id,
      cohort_version_id: cohort.id,
      effective_from: effectiveFrom,
      prerequisite_record_id: authorized.id,
    });
    if (!result) return;
    if (result.saved === false) {
      if (result.problem === PREREQUISITE_UNUSABLE) setRecord(null);
      return setNotice({ severity: 'error', text: result.problem });
    }
    setRecord(null);
    setLearner(null);
    setCohortId('');
    setNotice({
      severity: 'success',
      text: `Enrolled ${learner.first_name} ${learner.last_name} in ${cohort.name} from ${effectiveFrom}.`,
    });
  }

  return (
    <Stack spacing={2} component="section" aria-labelledby="enrol-learner-title">
      <Typography id="enrol-learner-title" variant="h6" component="h2">
        Enrol a learner
      </Typography>
      <LearnerPicker
        organizationId={organizationId}
        value={learner}
        onPick={(picked) => {
          setLearner(picked);
          setNotice(null);
        }}
        disabled={held}
      />
      {kinds.length === 0 ? (
        <Alert severity="info">
          Publish the prerequisite policy above first. A published policy cannot be read back yet, so publish it on this
          visit.
        </Alert>
      ) : (
        <TextField
          select
          SelectProps={{ native: true }}
          InputLabelProps={{ shrink: true }}
          label="Prerequisite kind"
          value={kindChosen}
          onChange={(event) => setKind(event.target.value)}
          disabled={held}
        >
          <option value="">Choose a kind</option>
          {offered.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </TextField>
      )}
      <Button
        variant="outlined"
        onClick={() => void authorize()}
        disabled={
          !online || !learner || !kindChosen || !!authorized || authorizing.state === 'busy' || enrolling.state !== 'idle'
        }
        sx={targetSx}
      >
        Authorize prerequisite
      </Button>
      <TextField
        select
        SelectProps={{ native: true }}
        InputLabelProps={{ shrink: true }}
        label="Class or cohort"
        value={cohortId}
        onChange={(event) => setCohortId(event.target.value)}
        disabled={enrolling.state !== 'idle'}
      >
        <option value="">Choose a class or cohort</option>
        {open.map((cohort) => (
          <option key={cohort.id} value={cohort.id}>
            {`${cohort.name} (${cohort.level_code})`}
          </option>
        ))}
      </TextField>
      <TextField
        type="date"
        InputLabelProps={{ shrink: true }}
        label="Effective from"
        value={effectiveFrom}
        onChange={(event) => setEffectiveFrom(event.target.value)}
        disabled={enrolling.state !== 'idle'}
      />
      <Button
        variant="contained"
        onClick={() => void enrol()}
        disabled={
          !online || !authorized || !cohortId || !effectiveFrom || enrolling.state === 'busy' || authorizing.state !== 'idle'
        }
        sx={targetSx}
      >
        Enrol learner
      </Button>
      {notice && (
        <Alert role={notice.severity === 'error' ? 'alert' : 'status'} severity={notice.severity}>
          {notice.text}
        </Alert>
      )}
    </Stack>
  );
}
