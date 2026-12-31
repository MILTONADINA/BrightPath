/**
 * Feature 77 FR-029: the school research catalogue approver's screen. History of
 * the acting school, newest first and one page at a time; activate from the
 * closed family list; withdraw a live activation picked from the history.
 * Online only, nothing queued. The backend decides every request.
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { fetchResearchActivations } from '@/lib/api/university/research-families';
import { parseResearchError } from '@/pages/university/research-supervision/research-error.helper';
import { ActivateForm } from './ActivateForm';
import { ActivationItem } from './ActivationItem';
import { COULD_NOT_LOAD, NOT_IN_RELEASE } from './refusal';

function History({ school, online }: { school: string; online: boolean }) {
  const history = useInfiniteQuery({
    queryKey: ['research-families', school],
    queryFn: ({ pageParam }) => fetchResearchActivations(school, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
    retry: false,
  });
  const reload = () => void history.refetch();

  if (history.isPending) return <Skeleton aria-label="Loading research families" height={120} />;
  if (history.error && parseResearchError(history.error).kind === 'disabled') {
    return <Alert severity="info" role="alert">{NOT_IN_RELEASE}</Alert>;
  }
  const retry = <Button color="inherit" onClick={reload} sx={{ minHeight: 48 }}>Retry</Button>;
  if (!history.data) return <Alert severity="error" role="alert" action={retry}>{COULD_NOT_LOAD}</Alert>;

  const items = history.data.pages.flatMap((page) => page.items);
  return (
    <Stack spacing={2}>
      <ActivateForm school={school} online={online} onDone={reload} />
      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" component="h2">Activation history</Typography>
        {history.error && <Alert severity="error" role="alert" action={retry}>{COULD_NOT_LOAD}</Alert>}
        {items.length === 0 ? (
          <Typography role="status">No research family has been activated for this school.</Typography>
        ) : (
          <List aria-label="Activation history">
            {items.map((activation) => (
              <ActivationItem key={activation.id} school={school} activation={activation} online={online} onDone={reload} />
            ))}
          </List>
        )}
        {history.hasNextPage && (
          <Button onClick={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage} sx={{ minHeight: 48 }}>
            Load more
          </Button>
        )}
      </Paper>
    </Stack>
  );
}

export default function ResearchFamiliesPage() {
  const { getCurrentOrganizationId } = useAuth();
  const online = useOnlineStatus();
  const school = getCurrentOrganizationId();
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 2 }}>Research Families</Typography>
      {!online && (
        <Alert severity="warning" role="status" sx={{ mb: 2 }}>
          You are offline. Changes need a connection; nothing is queued.
        </Alert>
      )}
      {school ? (
        <History key={school} school={school} online={online} />
      ) : (
        <Alert severity="warning">Choose a school to see its research families.</Alert>
      )}
    </Box>
  );
}
