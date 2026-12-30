import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import {
  listPendingEvidence,
  publishEvidence,
  type EvidenceFamilyKey,
} from '@/lib/api/alumni-evidence';
import { FailureAlert } from '../FailureAlert';
import { WRITE_FAILED } from '../readError.helpers';
import { useOwnWrite } from '../self/useOwnWrite';

/** J177-J179: what waits for a second named person, published from the list. */
export default function PendingSubmissions({ family, organizationId }: {
  family: EvidenceFamilyKey;
  organizationId: string;
}) {
  const client = useQueryClient();
  const list = useInfiniteQuery({
    queryKey: ['alumni', 'evidence', 'pending', family, organizationId],
    queryFn: ({ pageParam }) => listPendingEvidence(family, organizationId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
  });
  const write = useOwnWrite(() => void client.invalidateQueries({ queryKey: ['alumni', 'evidence'] }));
  const rows = list.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <Box component="section" sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="h6" component="h3">Waiting to be published</Typography>
      {list.isLoading && <CircularProgress aria-label="Loading waiting submissions" />}
      {list.error && <FailureAlert error={list.error} onRetry={() => void list.refetch()} />}
      {!!write.error && <FailureAlert error={write.error} fallback={WRITE_FAILED} />}
      {write.done && <Alert severity="success" role="status">Published.</Alert>}
      {!list.error && list.data && rows.length === 0 && (
        <Typography>Nothing is waiting to be published.</Typography>
      )}
      {rows.map((row) => (
        <Box key={row.submission_id} sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography>
            {row.subject_key}: {row.reason}, as of {row.snapshot_at.slice(0, 10)}, expires {row.expires_at.slice(0, 10)}
          </Typography>
          {row.submitted_by_me ? (
            <Typography>You submitted this; another named approver publishes it.</Typography>
          ) : (
            <Button variant="outlined" disabled={write.busy} sx={{ minHeight: 48 }}
              aria-label={`Publish ${row.subject_key}`}
              onClick={() => void write.run(() => publishEvidence(family, row.submission_id, organizationId))}>
              Publish
            </Button>
          )}
        </Box>
      ))}
      {list.hasNextPage && (
        <Button onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage} sx={{ minHeight: 48 }}>
          Load more
        </Button>
      )}
    </Box>
  );
}
