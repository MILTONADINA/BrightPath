/**
 * FR-024: the History tab's learner choice, from the published read the three
 * duties already hold. Learners are listed by name, class and value; no id is
 * shown or typed. A failed or paused read is never shown as an empty list.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { ReadFailure, Unanswered } from '@/components/assessments/GradesTable';
import { listPublishedGrades } from '@/lib/api/academic-publication/grade-publication';
import { formatGradeValue } from './LifecycleAlerts.helpers';
import { classDisplay, learnerDisplay, publishedGradesKey } from './PublishedGradesTable.helpers';

const PAGE_SIZE = 50;

interface Props {
  assessmentId: string;
  learnerId: string | null;
  onChoose: (learnerId: string) => void;
}

export function PublishedLearnerPicker({ assessmentId, learnerId, onChoose }: Props) {
  const query = useInfiniteQuery({
    queryKey: publishedGradesKey(assessmentId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      listPublishedGrades({ assessmentId, cursor: pageParam, limit: PAGE_SIZE }),
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  if (query.isPending) {
    return <Unanswered paused={query.isPaused} label="Loading learners..." retry={() => void query.refetch()} />;
  }
  if (query.isError && !query.isFetchNextPageError) {
    return <ReadFailure error={query.error} retry={() => void query.refetch()} />;
  }

  const rows = query.data?.pages.flatMap((p) => p.items) ?? [];
  // A chosen learner can leave the list (withdrawal); their history stays open.
  const listed = rows.some((row) => row.learner_id === learnerId);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2, alignItems: 'flex-start' }}>
      {rows.length === 0 && !query.hasNextPage ? (
        <Alert severity="info" role="status">No grade on this assessment is currently published.</Alert>
      ) : (
        <TextField
          select
          label="Learner"
          value={listed ? learnerId : ''}
          onChange={(e) => onChoose(e.target.value)}
          sx={{ minWidth: 320, '& .MuiInputBase-root': { minHeight: 48 } }}
        >
          {rows.map((row) => (
            <MenuItem key={row.learner_id} value={row.learner_id} sx={{ minHeight: 48 }}>
              {`${learnerDisplay(row.learner_name)} · ${classDisplay(row.class_name)} · ${formatGradeValue(row.value, row.max_value)}`}
            </MenuItem>
          ))}
        </TextField>
      )}
      {query.isFetchNextPageError && (
        <ReadFailure error={query.error} retry={() => void query.fetchNextPage()} />
      )}
      {query.hasNextPage && (
        <Button
          sx={{ minHeight: 48 }}
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
        >
          Show more learners
        </Button>
      )}
    </Box>
  );
}
