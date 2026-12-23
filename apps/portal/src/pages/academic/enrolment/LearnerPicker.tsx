/**
 * Picks one learner from a single bounded page of GET /students (feature 31
 * FR-039). Searching narrows the page; the list is never walked to its end. A
 * failed read is shown as failed, never as an empty list.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { fetchStudents } from '@/lib/api/students/list';
import { enrolmentRefusal, LOAD_FAILED, RELEASE_UNAVAILABLE } from './enrolment-acts.strings';

export type PickedLearner = { id: string; first_name: string; last_name: string; admission_number: string };

const PAGE_SIZE = 50;
const targetSx = { minBlockSize: 48 } as const;

export function LearnerPicker({
  organizationId,
  value,
  onPick,
  disabled,
}: {
  organizationId: string;
  value: PickedLearner | null;
  onPick: (learner: PickedLearner | null) => void;
  disabled: boolean;
}) {
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const page = useQuery({
    queryKey: ['enrol-learners', organizationId, search],
    queryFn: () => fetchStudents({ limit: PAGE_SIZE, offset: 0, search: search || undefined }),
    retry: false,
  });
  const learners = page.data?.students ?? [];
  const runSearch = () => {
    onPick(null);
    setSearch(typed.trim());
  };

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField
          label="Find a learner"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            runSearch();
          }}
          disabled={disabled}
          fullWidth
        />
        <Button variant="outlined" onClick={runSearch} disabled={disabled} sx={targetSx}>
          Search
        </Button>
      </Stack>
      {page.isLoading && <CircularProgress aria-label="Loading learners" />}
      {page.isError && (
        <Alert
          severity="error"
          role="alert"
          action={
            <Button onClick={() => void page.refetch()} sx={targetSx}>
              Retry
            </Button>
          }
        >
          {enrolmentRefusal(page.error) === RELEASE_UNAVAILABLE ? RELEASE_UNAVAILABLE : LOAD_FAILED}
        </Alert>
      )}
      {page.isSuccess && learners.length === 0 && <Alert severity="info">No learners match.</Alert>}
      {page.isSuccess && learners.length > 0 && (
        <TextField
          select
          SelectProps={{ native: true }}
          InputLabelProps={{ shrink: true }}
          label="Learner"
          value={value?.id ?? ''}
          onChange={(event) => onPick(learners.find((l) => l.id === event.target.value) ?? null)}
          disabled={disabled}
          fullWidth
        >
          <option value="">Choose a learner</option>
          {learners.map((learner) => (
            <option key={learner.id} value={learner.id}>
              {`${learner.last_name}, ${learner.first_name} (${learner.admission_number})`}
            </option>
          ))}
        </TextField>
      )}
      {page.isSuccess && page.data.total > learners.length && (
        <Typography variant="body2" role="status">
          Showing {learners.length} of {page.data.total} learners. Search to narrow the list.
        </Typography>
      )}
    </Stack>
  );
}
