/**
 * Feature 16 AC-J082-3: the current employment transition of a picked staff
 * member, for a holder of the stored exit-read grant. No id is typed and the
 * role-gated staff record is not read.
 */
import { useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import { DashboardLayout } from '@/components/DashboardLayout';
import { getCurrentTransition } from './employmentApi';
import { listExitSubjects, type ExitSubject } from './exitSubjectsApi';

function failureText(error: unknown): string {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  if (status === 403) return 'You are not allowed to see employment status.';
  if (status === 503) return "This is not available in your school's release.";
  return 'Could not load. Try again.';
}

function Failure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return (
    <Box role="alert" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
      <span>{failureText(error)}</span>
      <Button variant="outlined" sx={{ minHeight: 48 }} onClick={onRetry}>Retry</Button>
    </Box>
  );
}

function Current({ member }: { member: ExitSubject }) {
  const read = useQuery({
    queryKey: ['current-employment-transition', member.id],
    queryFn: () => getCurrentTransition(member.id),
    retry: false,
  });
  return (
    <Box component="section" aria-live="polite">
      <Typography component="h2" variant="h6">{member.full_name}</Typography>
      {read.isFetching && <CircularProgress size={24} aria-label="Loading status" />}
      {read.isError && !read.isFetching && <Failure error={read.error} onRetry={() => void read.refetch()} />}
      {read.isSuccess && read.data === null && <Typography>No current transition recorded.</Typography>}
      {read.data && (
        <Typography>
          {read.data.transition_type}, effective {read.data.effective_date}
        </Typography>
      )}
    </Box>
  );
}

export default function CurrentTransitionPage() {
  const [selected, setSelected] = useState<ExitSubject | null>(null);
  const list = useInfiniteQuery({
    queryKey: ['employment-exit-subjects'],
    queryFn: ({ pageParam }) => listExitSubjects(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography component="h1" variant="h5">Employment status</Typography>
        <Typography color="text.secondary">Pick a staff member to see their current transition.</Typography>
        {list.isPending && <CircularProgress size={24} aria-label="Loading staff" />}
        {list.isError && <Failure error={list.error} onRetry={() => void list.refetch()} />}
        {list.isSuccess && items.length === 0 && <Typography>No staff at your school.</Typography>}
        {items.length > 0 && (
          <List aria-label="Staff">
            {items.map((item) => (
              <ListItemButton
                key={item.id}
                selected={item.id === selected?.id}
                sx={{ minHeight: 48 }}
                onClick={() => setSelected(item)}
              >
                <ListItemText primary={item.full_name} secondary={item.staff_number} />
              </ListItemButton>
            ))}
          </List>
        )}
        {list.hasNextPage && (
          <Button sx={{ minHeight: 48, alignSelf: 'flex-start' }} disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            Load more
          </Button>
        )}
        {selected && <Current member={selected} />}
      </Box>
    </DashboardLayout>
  );
}
