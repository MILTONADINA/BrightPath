/** Feature 93 R-7 and H-1: unfinished platform payments and their exits. */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { decimalFromMinor, platformPaymentFailure } from '@/pages/finance/platform-payments/platform-payment-api';
import { HeldExitActions } from './HeldExitActions';
import { listReview } from './platform-payment-review-api';

export default function PlatformPaymentReviewPage() {
  const { user } = useAuth();
  const review = useInfiniteQuery({
    queryKey: ['platform-payment-review'],
    queryFn: ({ pageParam }) => listReview(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
  });
  const items = review.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <Box sx={{ p: 3, maxWidth: 900, display: 'grid', gap: 2 }}>
      <Typography variant="h4" component="h1">
        Payments to review
      </Typography>
      {review.isPending && <Typography role="status">Loading payments</Typography>}
      {review.isError && (
        <Alert severity="error" role="alert" action={<Button sx={{ minHeight: 48 }} onClick={() => void review.refetch()}>Retry</Button>}>
          {platformPaymentFailure(review.error, 'Could not load. Try again.')}
        </Alert>
      )}
      {review.isSuccess && items.length === 0 && <Typography>No payment needs review.</Typography>}
      {items.map((item) => (
        <Paper key={item.payment_id} variant="outlined" component="section" aria-label={`Payment ${item.payment_id}`} sx={{ p: 2, display: 'grid', gap: 1 }}>
          <Typography variant="h6" component="h2">
            {item.currency} {decimalFromMinor(item.amount_minor)} · {item.provider} · {item.status}
          </Typography>
          <Typography variant="body2">
            Tenant {item.tenant_id} · school {item.school_id}
          </Typography>
          <HeldExitActions item={item} operatorId={user?.id ?? ''} onDone={() => review.refetch()} />
        </Paper>
      ))}
      {review.hasNextPage && (
        <Button sx={{ minHeight: 48 }} disabled={review.isFetchingNextPage} onClick={() => void review.fetchNextPage()}>
          Load more
        </Button>
      )}
    </Box>
  );
}
