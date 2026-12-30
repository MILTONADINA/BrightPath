/**
 * feature-16 US-16.6 — Exit checklist (FR-008, FR-019).
 *
 * Lists one effective exit's custody work items (asset return, handover,
 * retention, payslip access, disputed amount, missing property), each with its
 * own status and retry. An interrupted completion stays visible as
 * "Interrupted" and can be resumed with the same idempotency key. Paged at 50
 * items per request (server cap 100). No item ever holds wages.
 */
import { useParams } from 'react-router-dom';
import { useInfiniteQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { listCustodyItems, type CustodyItem } from './employmentApi';
import { classifyEmploymentError } from './employmentErrors';
import { DeniedState, EmptyState, ErrorState, LoadingState, OfflineState } from './components/PageStates';
import { useOnline } from './components/PageStates.helpers';
import { ExitItemRow } from './components/exit/ExitItemRow';
import { AddCustodyItemForm } from './components/exit/AddCustodyItemForm';

const PAGE = 50;
type Pages = InfiniteData<{ items: CustodyItem[] }, number>;

export default function ExitChecklistPage() {
  const { staffId = '', transitionId = '' } = useParams<{ staffId: string; transitionId: string }>();
  const online = useOnline();
  const queryClient = useQueryClient();
  const queryKey = ['employment', 'exit', staffId, transitionId, 'items'];

  const query = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => listCustodyItems(staffId, transitionId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, all) => (last.items.length === PAGE ? all.length * PAGE : undefined),
    enabled: online && staffId !== '' && transitionId !== '',
    retry: false,
  });

  /** Updates one item in place so other items keep their own state. */
  const replaceItem = (updated: CustodyItem) => {
    queryClient.setQueryData<Pages>(queryKey, (data) =>
      data
        ? { ...data, pages: data.pages.map((p) => ({ items: p.items.map((i) => (i.id === updated.id ? updated : i)) })) }
        : data,
    );
  };

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const openCount = items.filter((i) => i.status !== 'done').length;

  let body;
  if (!staffId || !transitionId) body = <DeniedState />;
  else if (!online && !query.data) body = <OfflineState />;
  else if (query.isLoading) body = <LoadingState label="Loading work items" />;
  else if (query.isError) {
    body = <ErrorState kind={classifyEmploymentError(query.error).kind} onRetry={() => void query.refetch()} />;
  } else {
    body = (
      <>
        <Typography role="status" aria-live="polite">
          {items.length === 0 ? 'No work items yet.' : `${openCount} of ${items.length} work items still open.`}
        </Typography>
        {items.length === 0 ? (
          <EmptyState title="No work items yet">Add each return, handover or retention task separately below.</EmptyState>
        ) : (
          <List aria-label="Exit work items" disablePadding>
            {items.map((item) => (
              <ExitItemRow key={item.id} item={item} online={online} onDone={replaceItem} />
            ))}
          </List>
        )}
        {query.hasNextPage && (
          <Box>
            <Button variant="outlined" onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage || !online}>
              {query.isFetchingNextPage ? 'Loading…' : 'Show more'}
            </Button>
          </Box>
        )}
        <Divider />
        <AddCustodyItemForm
          staffId={staffId}
          transitionId={transitionId}
          online={online}
          onAdded={() => void query.refetch()}
        />
      </>
    );
  }

  return (
    <Box component="main" sx={{ maxWidth: 900, mx: 'auto', p: { xs: 2, md: 3 }, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography component="h1" variant="h4">
        Exit checklist
      </Typography>
      <Alert severity="info" role="note">
        Each item is tracked on its own. Access ends at the next protected step after the exit takes effect, but payslips stay
        available. A disputed amount, missing property or an allegation never holds wages; any lawful recovery needs its own
        separate approval.
      </Alert>
      {online ? null : query.data ? <OfflineState /> : null}
      <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>{body}</Paper>
    </Box>
  );
}
