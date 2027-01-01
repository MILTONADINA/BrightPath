/**
 * J090: a guardian declares what their learner must not be served. The guardian
 * link decides every call on the server. No clinical detail. Online only.
 */
import { useState, type FormEvent } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useIntentBook } from '@/components/duty-assignments/use-intent-book';
import { classifyCustodyError } from '@/components/boarding/custody/custody-request';
import { declareDietLimit, fetchDietLearners, fetchDietLimits, withdrawDietLimit } from '@/lib/api/diet-limits';

function refusal(error: unknown): string {
  const { kind } = classifyCustodyError(error);
  if (kind === 'unavailable') return "This is not available in your school's release.";
  if (kind === 'denied') return 'You do not have access to this information.';
  if (kind === 'not_confirmed') {
    return 'We did not get a confirmation. It may or may not have been saved. Try again: the same attempt is reused.';
  }
  return 'This could not be saved. Check the details and try again.';
}

export default function DietLimitsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const schoolId = getCurrentOrganizationId() ?? '';
  // A change of school starts the form and its intents afresh.
  return <DietLimits key={schoolId} schoolId={schoolId} />;
}

function DietLimits({ schoolId }: { schoolId: string }) {
  const learners = useInfiniteQuery({
    queryKey: ['diet-limit-learners', schoolId],
    queryFn: ({ pageParam }) => fetchDietLearners(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });
  const children = learners.data?.pages.flatMap((page) => page.rows) ?? [];
  const [chosen, setChosen] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const intents = useIntentBook();
  const learnerId = chosen || children[0]?.id || '';
  const limits = useInfiniteQuery({
    queryKey: ['diet-limits', learnerId],
    queryFn: ({ pageParam }) => fetchDietLimits(learnerId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
    enabled: learnerId !== '',
    retry: false,
  });

  const run = async (key: string, send: (intent: ReturnType<typeof intents.intentFor>) => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await send(intents.intentFor(key));
      intents.done(key);
      setText('');
      void limits.refetch();
    } catch (cause) {
      setError(refusal(cause));
    } finally {
      setBusy(false);
    }
  };

  const declare = (event: FormEvent) => {
    event.preventDefault();
    const value = text.trim();
    if (value) void run(`declare:${learnerId}:${value}`, (intent) => declareDietLimit(learnerId, value, intent));
  };

  const loadFailed = (retry: () => void) => (
    <Alert severity="error" role="alert" action={<Button onClick={retry} sx={{ minHeight: 48 }}>Try again</Button>}>
      Could not load. Try again.
    </Alert>
  );

  const rows = limits.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 640 }}>
      <Typography variant="h4" component="h1">Diet limits</Typography>
      <Typography color="text.secondary">
        Say what your child must not be served. Do not write medical details.
      </Typography>
      {learners.isLoading ? (
        <CircularProgress aria-label="Loading children" />
      ) : learners.isError ? (
        loadFailed(() => void learners.refetch())
      ) : !learnerId ? (
        <Alert severity="info">No child is linked to your account.</Alert>
      ) : (
        <>
          <TextField select label="Child" value={learnerId} onChange={(e) => { setChosen(e.target.value); setError(null); }}>
            {children.map((child) => (
              <MenuItem key={child.id} value={child.id} sx={{ minHeight: 48 }}>
                {child.name}
              </MenuItem>
            ))}
          </TextField>
          {learners.hasNextPage ? (
            <Button onClick={() => void learners.fetchNextPage()} sx={{ minHeight: 48 }}>Show more children</Button>
          ) : null}
          <Box component="form" onSubmit={declare} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            <TextField required label="Must not be served" value={text} inputProps={{ maxLength: 100 }}
              onChange={(e) => setText(e.target.value)} />
            <Button type="submit" variant="contained" disabled={busy || !text.trim()} sx={{ minHeight: 48 }}>
              Save limit
            </Button>
          </Box>
          {error ? <Alert severity="error" role="alert">{error}</Alert> : null}
          {limits.isLoading ? (
            <CircularProgress aria-label="Loading diet limits" />
          ) : limits.isError ? (
            loadFailed(() => void limits.refetch())
          ) : rows.length === 0 ? (
            <Typography color="text.secondary">No limits declared.</Typography>
          ) : (
            <List disablePadding>
              {rows.map((row) => (
                <ListItem key={row.id} divider disableGutters sx={{ gap: 1, flexWrap: 'wrap' }}>
                  <ListItemText
                    primary={row.diet_limit}
                    secondary={`${row.withdrawn_at ? 'Withdrawn' : 'Current'}, declared ${row.declared_at.slice(0, 10)}${
                      row.declared_by_me ? ' by you' : ' by another guardian'
                    }`}
                  />
                  {row.withdrawn_at ? null : (
                    <Button disabled={busy} sx={{ minHeight: 48 }}
                      onClick={() => void run(`withdraw:${row.id}`, (intent) => withdrawDietLimit(row.id, intent))}>
                      Withdraw
                    </Button>
                  )}
                </ListItem>
              ))}
            </List>
          )}
          {limits.hasNextPage ? (
            <Button onClick={() => void limits.fetchNextPage()} sx={{ minHeight: 48 }}>Show more</Button>
          ) : null}
        </>
      )}
    </Box>
  );
}
