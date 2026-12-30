/**
 * Picks one learner from GET /students/picker (feature 31 FR-039). Searching
 * narrows the list; a further page is read only on request. A failed read is shown as failed, never as an empty list.
 */
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Stack, TextField } from '@mui/material';
import { fetchLearnerPickerPage } from '@/lib/api/students/picker';
import { readProblem } from './enrolment-acts.strings';

export type PickedLearner = { id: string; first_name: string; last_name: string; admission_number: string };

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
  const page = useInfiniteQuery({
    queryKey: ['enrol-learners', organizationId, search],
    queryFn: ({ pageParam }) => fetchLearnerPickerPage(search, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
  });
  const learners = page.data?.pages.flatMap((part) => part.items) ?? [];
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
          {readProblem(page.error)}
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
      {page.hasNextPage && (
        <Button onClick={() => void page.fetchNextPage()} disabled={disabled} sx={targetSx}>
          Show more matching learners
        </Button>
      )}
    </Stack>
  );
}
