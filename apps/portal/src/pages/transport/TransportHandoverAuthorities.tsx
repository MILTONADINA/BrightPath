/**
 * Feature 38 FR-015.b (/transport/handover-authorities): choose a learner from
 * the server's list, then list, issue and revoke handover authorities. The
 * server decides every read and write by the stored named grant.
 */
import { useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Alert, Autocomplete, Box, Button, CircularProgress, TextField, Typography } from '@mui/material';
import {
  fetchHandoverLearners,
  handoverErrorText,
  isHandoverRefused,
  type HandoverLearner,
} from '@/lib/api/transport/handover-authorities';
import { LearnerAuthorities } from './handover/LearnerAuthorities';

const labelOf = (learner: HandoverLearner) => `${learner.full_name} (${learner.admission_number})`;

export default function TransportHandoverAuthorities() {
  const [learner, setLearner] = useState<HandoverLearner | null>(null);
  const [search, setSearch] = useState('');
  const learners = useQuery({
    queryKey: ['transport', 'handover-learners', search],
    queryFn: () => fetchHandoverLearners(search),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const none = learners.isSuccess && !search && learners.data.data.length === 0;

  let body;
  if (learners.isLoading) body = <CircularProgress aria-label="Loading learners" />;
  else if (learners.isError && isHandoverRefused(learners.error)) {
    body = <Alert severity="warning">{handoverErrorText(learners.error)}</Alert>;
  } else if (learners.isError && !learners.data) {
    body = (
      <Alert severity="error" action={<Button onClick={() => void learners.refetch()}>Retry</Button>}>
        {handoverErrorText(learners.error)}
      </Alert>
    );
  } else if (none) body = <Typography>No learners found at your school.</Typography>;
  else {
    body = (
      <>
        <Autocomplete
          options={learners.data?.data ?? []}
          value={learner}
          loading={learners.isFetching}
          getOptionLabel={labelOf}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          filterOptions={(options) => options}
          onInputChange={(_event, value, why) => {
            if (why === 'input') setSearch(value.trim().slice(0, 100));
          }}
          onChange={(_event, value) => setLearner(value)}
          renderOption={(props, option) => (
            <li {...props} key={option.id}>{labelOf(option)}</li>
          )}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Learner"
              helperText={learners.data?.next_cursor ? 'Type a name or admission number to see more learners.' : undefined}
            />
          )}
        />
        {learners.isError && <Alert severity="error">{handoverErrorText(learners.error)}</Alert>}
        {learner && <LearnerAuthorities key={learner.id} studentId={learner.id} />}
      </>
    );
  }

  return (
    <Box sx={{ maxWidth: 'md', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Typography variant="h4" component="h1">Handover authorities</Typography>
        <Typography color="text.secondary">Who may receive a learner at handover, and for how long.</Typography>
      </div>
      {body}
    </Box>
  );
}
