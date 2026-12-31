/**
 * Picks one learner from the enrolment grant's school (FR-013.f).
 * Searching starts a new page; only the user advances the list. A
 * failed read is shown as failed, never as an empty list.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Stack, TextField, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backend-api-client';
import { unwrapEnvelope } from '@/lib/api/academic-versions';
import { readProblem } from './enrolment-acts.strings';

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
  const [history, setHistory] = useState<string[]>([]);
  const cursor = history[history.length - 1];
  const page = useQuery({
    queryKey: ['enrol-learners', organizationId, search, cursor],
    queryFn: async () => {
      const { data } = await backendApi.get('/enrolment/learners', {
        params: { cursor, limit: PAGE_SIZE, search: search || undefined },
      });
      return unwrapEnvelope<{ data: PickedLearner[]; total: number; next_cursor: string | null }>(data);
    },
    retry: false,
  });
  const learners = page.data?.data ?? [];
  const next = page.data?.next_cursor;
  const goTo = (stack: string[]) => {
    onPick(null);
    setHistory(stack);
  };
  const runSearch = () => {
    goTo([]);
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
      {page.isSuccess && (cursor || next) && (
        <Stack direction="row" alignItems="center" spacing={1}>
          <Button disabled={disabled || !cursor} onClick={() => goTo(history.slice(0, -1))} sx={targetSx}>Previous</Button>
          <Typography variant="body2" role="status">Page {history.length + 1} · {page.data.total} learners</Typography>
          <Button disabled={disabled || !next} onClick={() => next && goTo([...history, next])} sx={targetSx}>Next</Button>
        </Stack>
      )}
    </Stack>
  );
}
