/**
 * Learner (GET /students, server search, one page of 100) and published class
 * (GET /academic/cohorts; the level is the class's own level code). Both ids come
 * from these answers only. The class filter of GET /students is not used.
 */
import { useDeferredValue, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { fetchStudents } from '@/lib/api/students/list';
import { listPublishedCohorts } from '@/lib/api/learner-onboard';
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
  const [search, setSearch] = useState('');
  const term = useDeferredValue(search.trim());
  const learners = useQuery({
    queryKey: ['enrol-learners', organizationId, term],
    queryFn: () => fetchStudents({ search: term || undefined, limit: 100 }),
  });
  const cohorts = useQuery({
    queryKey: ['enrol-cohorts', organizationId],
    queryFn: listPublishedCohorts,
  });

  return (
    <Stack spacing={2}>
      <TextField
        label={C.search}
        value={search}
        disabled={disabled}
        onChange={(event) => {
          onLearner('');
          setSearch(event.target.value);
        }}
      />
      {learners.isPending ? (
        <Skeleton variant="rounded" height={56} aria-label={C.loading} />
      ) : learners.isError ? (
        <ReadFailure error={learners.error} retry={() => void learners.refetch()} />
      ) : learners.data.students.length === 0 ? (
        <Alert severity="info">{C.noLearners}</Alert>
      ) : (
        <TextField
          select
          label={C.learner}
          value={learnerId}
          disabled={disabled}
          onChange={(event) => onLearner(event.target.value)}
          helperText={learners.data.total > learners.data.students.length ? C.moreLearners : undefined}
          slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        >
          <option value="">{C.choose}</option>
          {learners.data.students.map((s) => (
            <option key={s.id} value={s.id}>
              {`${s.first_name} ${s.last_name} (${s.admission_number})`}
            </option>
          ))}
        </TextField>
      )}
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
