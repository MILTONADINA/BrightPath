/**
 * features/feature-09 US-09.4. Delivery status at /communication/dispatches/:id.
 * One row per recipient and channel with a truthful label: Sent, Delivered
 * (only when the provider supports reports), Read (only on acknowledgement),
 * Failed or Being confirmed. Never Read from push or provider acceptance.
 */

import { useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import ErrorIcon from '@mui/icons-material/Error';
import HourglassTopIcon from '@mui/icons-material/HourglassTop';
import SendIcon from '@mui/icons-material/Send';
import RemoveCircleOutlineIcon from '@mui/icons-material/RemoveCircleOutline';
import { useInfiniteQuery } from '@tanstack/react-query';
import { isDenied } from '@/lib/api/comm-safety';
import {
  DISPATCH_PAGE_SIZE,
  type DeliveryLabel,
  deliveryStatus,
  fetchDispatchState,
} from '@/lib/api/comm-dispatch';
import { useCommCapabilities, useOnline } from '@/components/communication-safety/hooks';
import {
  DeniedState,
  EmptyState,
  ErrorStateBox,
  LoadingState,
  OfflineBanner,
  UncheckedState,
} from '@/components/communication-safety/SafetyStates';
import { TOUCH_TARGET } from '@/components/communication-safety/SafetyStates.helpers';

const ICONS: Record<DeliveryLabel, JSX.Element> = {
  Read: <DoneAllIcon aria-hidden="true" />,
  Delivered: <CheckCircleIcon aria-hidden="true" />,
  Sent: <SendIcon aria-hidden="true" />,
  Failed: <ErrorIcon aria-hidden="true" />,
  'Being confirmed': <HourglassTopIcon aria-hidden="true" />,
  'Not sent yet': <HourglassTopIcon aria-hidden="true" />,
  'Not sent': <RemoveCircleOutlineIcon aria-hidden="true" />,
};

const CHIP_COLOR = {
  success: 'success',
  info: 'info',
  error: 'error',
  warning: 'warning',
  neutral: 'default',
} as const;

const CHANNEL_LABELS: Record<string, string> = {
  sms: 'Text message',
  push: 'App notification',
  email: 'Email',
  in_app: 'In the app',
  whatsapp: 'WhatsApp',
};

export default function DispatchStatusPage() {
  const { id } = useParams<{ id: string }>();
  const caps = useCommCapabilities();
  const online = useOnline();
  const orgId = caps.organizationId;
  const canRead = caps.has('communication.outbox.read');

  const query = useInfiniteQuery({
    queryKey: ['dispatch-state', id, orgId],
    queryFn: ({ pageParam }) => fetchDispatchState(id as string, orgId as string, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => (last.has_more ? last.offset + DISPATCH_PAGE_SIZE : undefined),
    enabled: !!id && !!orgId && canRead && online,
    retry: false,
  });

  if (caps.isLoading) return <LoadingState label="Checking your access…" />;
  if (!canRead || !orgId || !id) {
    return (
      <Box sx={{ p: 3 }}>
        {caps.unchecked('communication.outbox.read') ? <UncheckedState onRetry={caps.retry} /> : <DeniedState />}
      </Box>
    );
  }

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography component="h1" variant="h5" sx={{ mb: 1 }}>
        Delivery status
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Read means the person acknowledged the message. Delivered appears only when the channel
        reports delivery. Sent means the provider accepted it.
      </Typography>
      {!online && <OfflineBanner />}
      {query.isLoading ? (
        <LoadingState label="Loading delivery status…" />
      ) : query.error ? (
        isDenied(query.error) ? (
          <DeniedState />
        ) : (
          <ErrorStateBox error={query.error} title="Delivery status unavailable" onRetry={() => void query.refetch()} />
        )
      ) : items.length === 0 ? (
        online ? <EmptyState message="No recipients for this message yet." /> : null
      ) : (
        <TableContainer component={Paper}>
          <Table size="small" aria-label="Delivery status per recipient and channel">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Recipient</TableCell>
                <TableCell scope="col">Channel</TableCell>
                <TableCell scope="col">Status</TableCell>
                <TableCell scope="col">Details</TableCell>
                <TableCell scope="col">Updated</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => {
                const view = deliveryStatus(item);
                return (
                  <TableRow key={item.operation_ref}>
                    <TableCell>
                      <bdi>{item.recipient_relationship_id}</bdi>
                    </TableCell>
                    <TableCell>{CHANNEL_LABELS[item.channel] ?? item.channel}</TableCell>
                    <TableCell>
                      <Chip icon={ICONS[view.label]} label={view.label} color={CHIP_COLOR[view.tone]} size="small" />
                    </TableCell>
                    <TableCell>{view.explanation}</TableCell>
                    <TableCell>{new Date(item.updated_at).toLocaleString()}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {query.hasNextPage && (
        <Button
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage || !online}
          sx={{ ...TOUCH_TARGET, mt: 2 }}
        >
          {query.isFetchingNextPage ? 'Loading…' : 'Show more recipients'}
        </Button>
      )}
    </Box>
  );
}
