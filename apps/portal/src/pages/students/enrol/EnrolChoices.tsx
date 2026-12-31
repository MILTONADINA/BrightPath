/**
 * Learner (GET /students/picker, keyset) and published class (GET
 * /academic/cohorts; the level is the class's own level code). Both ids come
 * from these answers only.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { listPublishedCohorts } from '@/lib/api/learner-onboard';
import { LearnerPicker, type PickedLearner } from '@/pages/academic/enrolment/LearnerPicker';
import { ReadFailure } from './ReadFailure';
import { ENROL_COPY as C } from './enrol.strings';

interface Props {
  organizationId: string;
  learnerId: string;
  cohortId: string;
  disabled: boolean;
  onLearner: (id: string) => void;
  onCohort: (id: string) => void;
}

export function EnrolChoices({ organizationId, learnerId, cohortId, disabled, onLearner, onCohort }: Props) {
  const [picked, setPicked] = useState<PickedLearner | null>(null);
  const cohorts = useQuery({
    queryKey: ['enrol-cohorts', organizationId],
    queryFn: listPublishedCohorts,
  });

  return (
    <Stack spacing={2}>
      <LearnerPicker
        organizationId={organizationId}
        value={learnerId ? picked : null}
        onPick={(learner) => {
          setPicked(learner);
          onLearner(learner?.id ?? '');
        }}
        disabled={disabled}
      />
      {cohorts.isPending ? (
        <Skeleton variant="rounded" height={56} aria-label={C.loading} />
      ) : cohorts.isError ? (
        <ReadFailure error={cohorts.error} retry={() => void cohorts.refetch()} />
      ) : cohorts.data.cohorts.length === 0 ? (
        <Alert severity="info">{C.noCohorts}</Alert>
      ) : (
        <TextField
          select
          label={C.cohort}
          value={cohortId}
          disabled={disabled}
          onChange={(event) => onCohort(event.target.value)}
          helperText={cohorts.data.truncated ? C.moreCohorts : undefined}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        >
          <option value="">{C.choose}</option>
          {cohorts.data.cohorts.map((c) => (
            <option key={c.id} value={c.id}>
              {`${c.name} (${c.level_code})`}
            </option>
          ))}
        </TextField>
      )}
    </Stack>
  );
}
