/**
 * Feature 63 FR-023 (/analytics/learner-view): pick a learner from the
 * server's list and read their published indicator values. No score. Every
 * opening is audited by the server.
 */
import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Alert, Autocomplete, Box, Button, CircularProgress, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchLearnerIndicators,
  fetchViewLearners,
  type LearnerViewBasis,
  type ViewLearner,
} from '@/lib/api/analytics/learner-indicator-view';
import { LearnerIndicatorValues } from './LearnerIndicatorValues';

const isRefusal = (error: unknown) => (error as { response?: { status?: number } } | null)?.response?.status === 403;
const labelOf = (learner: ViewLearner) => `${learner.full_name} (${learner.admission_number})`;

function useLearners(schoolId: string, basis: LearnerViewBasis) {
  return useInfiniteQuery({
    queryKey: ['learner-view', schoolId, basis],
    queryFn: ({ pageParam }) => fetchViewLearners(schoolId, basis, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
}

function SchoolView({ schoolId }: { schoolId: string }) {
  const taught = useLearners(schoolId, 'taught-learners');
  const welfare = useLearners(schoolId, 'welfare-learners');
  const [wanted, setWanted] = useState<LearnerViewBasis>('taught-learners');
  const [learner, setLearner] = useState<ViewLearner | null>(null);
  const open: LearnerViewBasis[] = [
    ...(taught.isSuccess ? ['taught-learners' as const] : []),
    ...(welfare.isSuccess ? ['welfare-learners' as const] : []),
  ];
  const basis = open.includes(wanted) ? wanted : open[0];
  const list = basis === 'welfare-learners' ? welfare : taught;
  const values = useQuery({
    queryKey: ['learner-view', schoolId, basis, 'values', learner?.id],
    queryFn: () => fetchLearnerIndicators(schoolId, basis!, learner!.id),
    enabled: !!basis && !!learner,
    retry: false,
    // Each opening is audited and read fresh.
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  if (taught.isLoading || welfare.isLoading) return <CircularProgress aria-label="Loading learners" />;
  const failed = [taught, welfare].filter((q) => q.isError && !isRefusal(q.error));
  const retry = failed.length > 0 && (
    <Alert severity="error" action={<Button onClick={() => failed.forEach((q) => void q.refetch())}>Try again</Button>}>
      We could not read your learners.
    </Alert>
  );
  if (!basis) return retry || <Alert severity="warning">You do not have access to this area.</Alert>;
  const options = list.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <>
      {retry}
      {open.length > 1 && (
        <ToggleButtonGroup
          exclusive
          value={basis}
          onChange={(_event, value: LearnerViewBasis | null) => {
            if (!value) return;
            setWanted(value);
            setLearner(null);
          }}
          aria-label="Whose view"
        >
          <ToggleButton value="taught-learners">Learners I teach</ToggleButton>
          <ToggleButton value="welfare-learners">Welfare</ToggleButton>
        </ToggleButtonGroup>
      )}
      {options.length === 0 ? (
        <Typography>No learners to show.</Typography>
      ) : (
        <Autocomplete
          options={options}
          value={learner}
          getOptionLabel={labelOf}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          onChange={(_event, value) => setLearner(value)}
          renderOption={(props, option) => (
            <li {...props} key={option.id}>{labelOf(option)}</li>
          )}
          renderInput={(params) => <TextField {...params} label="Learner" />}
        />
      )}
      {list.hasNextPage && <Button onClick={() => void list.fetchNextPage()}>More learners</Button>}
      {values.isFetching && <CircularProgress aria-label="Loading indicators" />}
      {values.isError && (
        <Alert severity="error" action={<Button onClick={() => void values.refetch()}>Try again</Button>}>
          We could not open this learner. Nothing is shown.
        </Alert>
      )}
      {learner && values.isSuccess && values.data.length === 0 && (
        <Typography>No published indicator value is recorded for this learner.</Typography>
      )}
      {learner && values.isSuccess && values.data.length > 0 && <LearnerIndicatorValues rows={values.data} />}
    </>
  );
}

export default function LearnerIndicatorView() {
  const { getCurrentOrganizationId } = useAuth();
  const schoolId = getCurrentOrganizationId();
  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Typography variant="h4" component="h1">Learner indicators</Typography>
        <Typography color="text.secondary">Published counts for one learner. They are not a score or a prediction. Each opening is recorded.</Typography>
      </div>
      {schoolId ? <SchoolView key={schoolId} schoolId={schoolId} /> : <Alert severity="info">Choose a school first.</Alert>}
    </Box>
  );
}
