/** Feature 38 FR-015.b: one learner's authorities, newest first. */
import { useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import {
  fetchHandoverAuthorities,
  handoverErrorText,
  type HandoverAuthority,
} from '@/lib/api/transport/handover-authorities';
import { IssueHandoverForm } from './IssueHandoverForm';
import { RevokeHandoverDialog } from './RevokeHandoverDialog';

function stateOf(row: HandoverAuthority, now: Date): string {
  if (row.revoked_at) return 'Revoked';
  if (row.valid_to && new Date(row.valid_to) <= now) return 'Ended';
  return new Date(row.valid_from) > now ? 'Starts later' : 'Current';
}
const when = (value: string | null) => (value ? new Date(value).toLocaleString() : 'no end');

export function LearnerAuthorities({ studentId }: { studentId: string }) {
  const queryClient = useQueryClient();
  const [revoking, setRevoking] = useState<HandoverAuthority | null>(null);
  const key = ['transport', 'handover-authorities', studentId];
  const list = useInfiniteQuery({
    queryKey: key,
    queryFn: ({ pageParam }) => fetchHandoverAuthorities(studentId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: key });
  const rows = list.data?.pages.flatMap((p) => p.data) ?? [];
  const now = new Date();

  return (
    <Stack spacing={3}>
      <Box component="section" aria-label="Handover authorities">
        {list.isLoading && <CircularProgress aria-label="Loading authorities" />}
        {list.isError && (
          <Alert severity="error" action={<Button onClick={() => void list.refetch()}>Retry</Button>}>
            {handoverErrorText(list.error)}
          </Alert>
        )}
        {list.isSuccess && rows.length === 0 && <Typography>No handover authorities for this learner.</Typography>}
        <Stack spacing={1}>
          {rows.map((row) => (
            <Paper key={row.id} variant="outlined" sx={{ p: 2, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
              <Box sx={{ flex: 1, minWidth: 200 }}>
                <Typography sx={{ fontWeight: 600 }}>{row.recipient_ref}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {when(row.valid_from)} to {when(row.valid_to)}
                </Typography>
              </Box>
              <Chip label={stateOf(row, now)} />
              {!row.revoked_at && (
                <Button color="error" onClick={() => setRevoking(row)} aria-label={`Revoke ${row.recipient_ref}`}>
                  Revoke
                </Button>
              )}
            </Paper>
          ))}
        </Stack>
        {list.hasNextPage && (
          <Button onClick={() => void list.fetchNextPage()} disabled={list.isFetchingNextPage}>Load more</Button>
        )}
      </Box>
      <IssueHandoverForm studentId={studentId} onIssued={refresh} />
      {revoking && (
        <RevokeHandoverDialog
          authority={revoking}
          onClose={() => setRevoking(null)}
          onRevoked={() => {
            setRevoking(null);
            refresh();
          }}
        />
      )}
    </Stack>
  );
}
