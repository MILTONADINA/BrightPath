import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CancelIcon from '@mui/icons-material/Cancel';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LeftOutCounts } from './LeftOutCounts';
import { decideNotice, readNotices, writeFailure, type Notice, type NoticeQueue } from './bulk-notices-api';
import { STRINGS } from './bulk-notices.strings';

const targetSx = { minBlockSize: 48 } as const;

const STATUS = {
  pending: { label: 'Waiting for approval by a second person', Icon: HourglassEmptyIcon },
  sent: { label: 'Approved (test send)', Icon: CheckCircleIcon },
  rejected: { label: 'Rejected', Icon: CancelIcon },
} as const;

export function LoadFailure({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert severity="error" role="alert" action={<Button onClick={onRetry} sx={targetSx}>Retry</Button>}>
      {STRINGS.loadFailed}
    </Alert>
  );
}

export function NoticeList({ queue }: { queue: NoticeQueue }) {
  const client = useQueryClient();
  const notices = useInfiniteQuery({
    queryKey: ['bulk-notices', queue],
    queryFn: ({ pageParam }) => readNotices(queue, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
  });
  const decide = useMutation({
    mutationFn: (input: { id: string; decision: 'approve' | 'reject' }) =>
      decideNotice(input.id, input.decision),
    onSettled: () => client.invalidateQueries({ queryKey: ['bulk-notices'] }),
  });

  if (notices.isError) return <LoadFailure onRetry={() => void notices.refetch()} />;
  if (!notices.data) return <CircularProgress aria-label="Loading notices" />;
  const items: Notice[] = notices.data.pages.flatMap((page) => page.items);

  return (
    <Stack spacing={2}>
      {decide.isError && <Alert severity="error" role="alert">{writeFailure(decide.error)}</Alert>}
      {items.length === 0 && <Typography>{STRINGS.empty}</Typography>}
      {items.map((notice) => {
        const { label, Icon } = STATUS[notice.status];
        return (
          <Box key={notice.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
            <Typography variant="subtitle1">{notice.title}</Typography>
            <Typography variant="body2">{notice.body}</Typography>
            <Typography variant="body2" color="text.secondary">
              {notice.class_name}
              {/* The approver's numbers are LeftOutCounts below. */}
              {(queue === 'own' || notice.requested_by_me) &&
                `: ${notice.status === 'sent' ? notice.recipient_count : notice.estimated_count} guardians`}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Icon fontSize="small" aria-hidden />
              <Typography variant="body2">{label}</Typography>
            </Box>
            {queue === 'pending' && notice.requested_by_me && (
              <Typography variant="body2">You drafted this notice. Another person must decide it.</Typography>
            )}
            {queue === 'pending' && !notice.requested_by_me && (
              <LeftOutCounts leftOut={notice.left_out} />
            )}
            {queue === 'pending' && !notice.requested_by_me && (
              <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                <Button
                  variant="contained"
                  sx={targetSx}
                  disabled={decide.isPending}
                  aria-label={`Approve ${notice.title}`}
                  onClick={() => decide.mutate({ id: notice.id, decision: 'approve' })}
                >
                  Approve
                </Button>
                <Button
                  variant="outlined"
                  sx={targetSx}
                  disabled={decide.isPending}
                  aria-label={`Reject ${notice.title}`}
                  onClick={() => decide.mutate({ id: notice.id, decision: 'reject' })}
                >
                  Reject
                </Button>
              </Stack>
            )}
          </Box>
        );
      })}
      {notices.hasNextPage && (
        <Button onClick={() => void notices.fetchNextPage()} sx={targetSx}>Load more</Button>
      )}
    </Stack>
  );
}
