/**
 * Feature 83 FR-020 (/consents/class-check): pick a class and purposes from the
 * server's lists, then read yes or no per learner. The server decides by the
 * stored grant at the chosen school; a change of school starts over.
 */
import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Alert, Autocomplete, Box, Button, CircularProgress, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import {
  checkClassConsents,
  fetchConsentClasses,
  fetchConsentPurposes,
  type ConsentClass,
} from '@/lib/api/consents/class-check';
import { ClassConsentResults } from './ClassConsentResults';

const FAILED = 'We could not read this. Nothing was changed.';

function Failed({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert severity="error" action={<Button onClick={onRetry}>Try again</Button>}>
      {FAILED}
    </Alert>
  );
}

function SchoolCheck({ schoolId }: { schoolId: string }) {
  const [chosen, setChosen] = useState<ConsentClass | null>(null);
  const [purposes, setPurposes] = useState<string[]>([]);
  const [asked, setAsked] = useState<{ classId: string; purposes: string[] } | null>(null);

  const classes = useInfiniteQuery({
    queryKey: ['consent-check', schoolId, 'classes'],
    queryFn: ({ pageParam }) => fetchConsentClasses(schoolId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    retry: false,
  });
  const known = useQuery({
    queryKey: ['consent-check', schoolId, 'purposes'],
    queryFn: () => fetchConsentPurposes(schoolId),
    retry: false,
  });
  // An answer is read again each time: consent can be withdrawn at any moment.
  const answers = useInfiniteQuery({
    queryKey: ['consent-check', schoolId, 'answers', asked],
    queryFn: ({ pageParam }) =>
      checkClassConsents(schoolId, {
        class_section_id: asked!.classId,
        purposes: asked!.purposes,
        ...(pageParam ? { cursor: pageParam } : {}),
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: asked !== null,
    retry: false,
    gcTime: 0,
  });

  if (classes.isLoading || known.isLoading) return <CircularProgress aria-label="Loading classes" />;
  if (classes.isError || known.isError) {
    return <Failed onRetry={() => void Promise.all([classes.refetch(), known.refetch()])} />;
  }
  const options = classes.data?.pages.flatMap((page) => page.data) ?? [];
  if (options.length === 0) return <Typography>No classes found at your school.</Typography>;
  if ((known.data ?? []).length === 0) {
    return <Typography>No consent has been asked at this school yet, so every answer is no.</Typography>;
  }
  const rows = answers.data?.pages.flatMap((page) => page.data) ?? [];

  return (
    <>
      <Autocomplete
        options={options}
        value={chosen}
        getOptionLabel={(option) => option.name}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onChange={(_event, value) => {
          setChosen(value);
          setAsked(null);
        }}
        renderOption={(props, option) => (
          <li {...props} key={option.id}>{option.name}</li>
        )}
        renderInput={(params) => <TextField {...params} label="Class" />}
      />
      {classes.hasNextPage && <Button onClick={() => void classes.fetchNextPage()}>More classes</Button>}
      <Autocomplete
        multiple
        options={known.data ?? []}
        value={purposes}
        onChange={(_event, value) => {
          setPurposes(value.slice(0, 10));
          setAsked(null);
        }}
        renderInput={(params) => <TextField {...params} label="Purposes (up to 10)" />}
      />
      <Button
        variant="contained"
        disabled={!chosen || purposes.length === 0 || answers.isFetching}
        onClick={() =>
          asked ? void answers.refetch() : setAsked({ classId: chosen!.id, purposes: [...purposes] })
        }
      >
        Check consents
      </Button>
      {answers.isFetching && <CircularProgress aria-label="Checking consents" />}
      {answers.isError && <Failed onRetry={() => void answers.refetch()} />}
      {asked && answers.isSuccess && rows.length === 0 && <Typography>No learners are in this class.</Typography>}
      {asked && !answers.isError && rows.length > 0 && (
        <ClassConsentResults rows={rows} purposes={asked.purposes} />
      )}
      {answers.hasNextPage && <Button onClick={() => void answers.fetchNextPage()}>More learners</Button>}
    </>
  );
}

export default function ClassConsentCheck() {
  const { getCurrentOrganizationId } = useAuth();
  const schoolId = getCurrentOrganizationId();
  return (
    <Box sx={{ maxWidth: 'md', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <div>
        <Typography variant="h4" component="h1">Consent check</Typography>
        <Typography color="text.secondary">
          Yes or no for each learner of one class. No means not recorded or not agreed.
        </Typography>
      </div>
      {schoolId ? <SchoolCheck key={schoolId} schoolId={schoolId} /> : <Alert severity="info">Choose a school first.</Alert>}
    </Box>
  );
}
