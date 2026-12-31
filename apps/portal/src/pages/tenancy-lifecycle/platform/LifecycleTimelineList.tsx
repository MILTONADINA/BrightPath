/**
 * Tenant lifecycle timeline (feature 36 US-36.3): restriction, suspension,
 * cancellation, subscription-terms and trial facts from
 * GET /platform/tenants/:id/lifecycle, keyset-paged (100 per page, "Load
 * more"). Control-plane facts only; no school content is read or shown.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { useEffect } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useStepUpLapse } from '../organization/step-up-lapse';
import { backendApi } from '@/lib/backend-api';
import { isDenied } from '../lifecycle-screen-shared';
import { DENIED_COPY, formatInstant, platformRefusalMessage } from './platform-lifecycle-shared';
import { timelineQueryKey } from './LifecycleTimelineList.helpers';

export interface TimelineEntry {
  id: string;
  source: 'restriction' | 'suspension' | 'cancellation' | 'subscription_terms' | 'trial' | string;
  subject_id: string;
  transition: string;
  occurred_at: string;
  effective_at: string | null;
  actor_id: string | null;
  reason: string | null;
}

export interface TimelinePage {
  items: TimelineEntry[];
  next_cursor: string | null;
}

export const TIMELINE_PAGE_SIZE = 100;

const SOURCE_LABEL: Record<string, string> = {
  restriction: 'Restriction',
  suspension: 'Entitlement suspension',
  cancellation: 'Service cancellation',
  subscription_terms: 'Subscription terms',
  trial: 'Trial',
};

interface LifecycleTimelineListProps {
  tenantId: string;
  onLiftSuspension?: (suspensionId: string) => void;
  online: boolean;
}

export default function LifecycleTimelineList({ tenantId, onLiftSuspension, online }: LifecycleTimelineListProps) {
  const timeline = useInfiniteQuery({
    queryKey: timelineQueryKey(tenantId),
    retry: false,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }) => {
      const params: Record<string, string | number> = { limit: TIMELINE_PAGE_SIZE };
      if (pageParam) params.cursor = pageParam;
      const response = await backendApi.get<TimelinePage>(`/platform/tenants/${tenantId}/lifecycle`, { params });
      return response.data;
    },
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  const lapsed = useStepUpLapse();
  const readError = timeline.error;
  useEffect(() => {
    if (readError) lapsed(readError);
    // One report per refused read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readError]);

  if (timeline.isLoading) {
    return <Skeleton variant="rounded" height={200} aria-label="Loading lifecycle timeline" />;
  }
  if (timeline.isError && !timeline.data) {
    return (
      <Alert severity={isDenied(timeline.error) ? 'info' : 'error'}>
        {isDenied(timeline.error) ? DENIED_COPY : platformRefusalMessage(timeline.error)}
      </Alert>
    );
  }
  const entries = timeline.data?.pages.flatMap((p) => p.items) ?? [];
  if (entries.length === 0) {
    return <Typography variant="body2" role="status">No lifecycle events have been recorded for this tenant.</Typography>;
  }

  return (
    <Box>
      <List aria-label="Lifecycle timeline" dense>
        {entries.map((entry) => (
          <ListItem key={`${entry.source}-${entry.id}`} divider alignItems="flex-start">
            <ListItemText
              primary={`${SOURCE_LABEL[entry.source] ?? entry.source}: ${entry.transition.replace(/_/g, ' ')}`}
              secondary={
                <>
                  Recorded {formatInstant(entry.occurred_at)}
                  {entry.effective_at ? `; effective ${formatInstant(entry.effective_at)}` : ''}
                  {entry.reason ? `. Reason: ${entry.reason}` : ''}
                </>
              }
            />
            {onLiftSuspension && entry.source === 'restriction' && (
              <Link
                component={RouterLink}
                to={`/platform-admin/tenants/${tenantId}/restriction?restriction=${entry.subject_id}`}
                sx={{ ml: 2, whiteSpace: 'nowrap', alignSelf: 'center' }}
              >
                Open restriction
              </Link>
            )}
            {onLiftSuspension && entry.source === 'suspension' && (
              <Button
                size="small"
                sx={{ ml: 2, whiteSpace: 'nowrap', alignSelf: 'center' }}
                disabled={!online}
                onClick={() => onLiftSuspension(entry.subject_id)}
              >
                Lift this suspension
              </Button>
            )}
          </ListItem>
        ))}
      </List>
      {timeline.isFetchNextPageError && (
        <Alert severity="error" sx={{ mt: 1 }}>{platformRefusalMessage(timeline.error)}</Alert>
      )}
      {timeline.hasNextPage && (
        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 1 }}>
          <Button onClick={() => void timeline.fetchNextPage()} disabled={timeline.isFetchingNextPage}>
            {timeline.isFetchingNextPage ? 'Loading…' : 'Load more'}
          </Button>
        </Box>
      )}
    </Box>
  );
}
