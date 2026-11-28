/**
 * feature-16 US-16.1 — My concerns: status only.
 *
 * Lists the caller's own complaints and safeguarding reports as status chips
 * and dates. No allegation text, category or other person's details are shown
 * (Screen Requirements "My concerns"). Each list is paged (25 per page, server
 * cap 100) and has its own loading, empty, error, denied and offline state.
 */
import type { ReactNode } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { listMyComplaints, listMySafeguardingReports, type ConcernStatus, type Page } from './employmentApi';
import { classifyEmploymentError } from './employmentErrors';
import { EmptyState, ErrorState, LoadingState, OfflineState, StatusChip } from './components/PageStates';
import { useOnline } from './components/PageStates.helpers';

function ConcernList({
  title,
  queryKey,
  fetchPage,
  online,
}: {
  title: string;
  queryKey: string;
  fetchPage: (cursor?: string) => Promise<Page<ConcernStatus>>;
  online: boolean;
}) {
  const query = useInfiniteQuery({
    queryKey: ['employment', 'mine', queryKey],
    queryFn: ({ pageParam }) => fetchPage(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore && last.nextCursor ? last.nextCursor : undefined),
    enabled: online,
    retry: false,
  });
  const headingId = `${queryKey}-heading`;
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  let body: ReactNode;
  if (!online && !query.data) body = <OfflineState />;
  else if (query.isLoading) body = <LoadingState />;
  else if (query.isError) {
    body = <ErrorState kind={classifyEmploymentError(query.error).kind} onRetry={() => void query.refetch()} />;
  } else if (items.length === 0) {
    body = <EmptyState title="Nothing here yet">When you send one, its status will appear here.</EmptyState>;
  } else {
    body = (
      <List aria-labelledby={headingId} disablePadding>
        {items.map((item, index) => (
          <ListItem key={item.id} divider sx={{ display: 'flex', gap: 2, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <Typography>
              {title.replace(/s$/, '')} {index + 1}
              {item.received_on ? ` · received ${item.received_on}` : ''}
            </Typography>
            <StatusChip status={item.status} />
          </ListItem>
        ))}
      </List>
    );
  }

  return (
    <Paper component="section" aria-labelledby={headingId} sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography id={headingId} component="h2" variant="h6">
        {title}
      </Typography>
      {body}
      {query.hasNextPage && (
        <Box>
          <Button variant="outlined" onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage || !online}>
            {query.isFetchingNextPage ? 'Loading…' : 'Show more'}
          </Button>
        </Box>
      )}
    </Paper>
  );
}

export default function MyConcernsPage() {
  const online = useOnline();
  return (
    <Box component="main" sx={{ maxWidth: 760, mx: 'auto', p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography component="h1" variant="h4">
        My concerns
      </Typography>
      <Typography sx={{ color: 'text.secondary' }}>
        This page shows only the status of what you have sent. To raise something new,{' '}
        <RouterLink to="/employment/report-concern">report a concern</RouterLink>.
      </Typography>
      <ConcernList title="Complaints" queryKey="complaints" fetchPage={listMyComplaints} online={online} />
      <ConcernList title="Safeguarding reports" queryKey="safeguarding" fetchPage={listMySafeguardingReports} online={online} />
    </Box>
  );
}
