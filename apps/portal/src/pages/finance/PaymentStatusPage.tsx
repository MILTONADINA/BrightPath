/**
 * J076: stored status of initiated mobile-money payments. The person picks a
 * listed initiation; no reference is typed. Read only: nothing here asks a
 * provider or records money.
 */
import { useState } from 'react';
import { useInfiniteQuery, useMutation } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import CancelIcon from '@mui/icons-material/Cancel';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import ScheduleIcon from '@mui/icons-material/Schedule';
import { DashboardLayout } from '@/components/DashboardLayout';
import { getPaymentStatus, listPaymentInitiations, type PaymentInitiation } from '@/lib/api/payment-status';

const STATUS = {
  pending: { label: 'Pending', Icon: ScheduleIcon },
  completed: { label: 'Completed', Icon: CheckCircleIcon },
  failed: { label: 'Failed', Icon: CancelIcon },
  cancelled: { label: 'Cancelled', Icon: CancelIcon },
} as const;

function failureText(error: unknown): string {
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  if (status === 403) return 'You are not allowed to see payment status.';
  if (status === 503) return "This is not available in your school's release.";
  return 'Could not load. Try again.';
}

function Row({ item }: { item: PaymentInitiation }) {
  const check = useMutation({ mutationFn: () => getPaymentStatus(item.reference) });
  const current = check.data ?? item;
  const known = STATUS[current.status as keyof typeof STATUS];
  const Icon = known?.Icon ?? HelpOutlineIcon;
  return (
    <Box component="li" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, py: 1, borderBottom: 1, borderColor: 'divider' }}>
      <Box sx={{ flex: '1 1 14rem' }}>
        <Typography>{current.receipt_number}</Typography>
        <Typography variant="body2" color="text.secondary">
          {current.method}, started {new Date(current.initiated_at).toLocaleString()}
        </Typography>
      </Box>
      <Box role="status" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Icon fontSize="small" aria-hidden />
        <span>{known?.label ?? 'Unknown'}</span>
      </Box>
      <Button
        variant="outlined"
        sx={{ minHeight: 48 }}
        disabled={check.isPending}
        onClick={() => check.mutate()}
        aria-label={`Check status of ${current.receipt_number}`}
      >
        Check status
      </Button>
      {check.isError && (
        <Box role="alert" sx={{ width: '100%' }}>
          {failureText(check.error)} The outcome is unknown; do not initiate another charge.
        </Box>
      )}
    </Box>
  );
}

export default function PaymentStatusPage() {
  const [retries, setRetries] = useState(0);
  const list = useInfiniteQuery({
    queryKey: ['payment-initiations', retries],
    queryFn: ({ pageParam }) => listPaymentInitiations(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
    retry: false,
  });
  const items = list.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <DashboardLayout>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography component="h1" variant="h5">Payment status</Typography>
        <Typography color="text.secondary">
          The status recorded here. A pending payment is not yet money received.
        </Typography>
        {list.isPending && <CircularProgress size={24} aria-label="Loading payments" />}
        {list.isError && (
          <Box role="alert" sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 1 }}>
            <span>{failureText(list.error)}</span>
            <Button variant="outlined" sx={{ minHeight: 48 }} onClick={() => setRetries((n) => n + 1)}>Retry</Button>
          </Box>
        )}
        {list.isSuccess && items.length === 0 && <Typography>No mobile-money payments have been started.</Typography>}
        {items.length > 0 && (
          <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
            {items.map((item) => <Row key={item.payment_id} item={item} />)}
          </Box>
        )}
        {list.hasNextPage && (
          <Button sx={{ minHeight: 48, alignSelf: 'flex-start' }} disabled={list.isFetchingNextPage} onClick={() => void list.fetchNextPage()}>
            Load more
          </Button>
        )}
      </Box>
    </DashboardLayout>
  );
}
