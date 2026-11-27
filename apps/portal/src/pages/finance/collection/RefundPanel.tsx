/**
 * Provider operations: refund panel (feature 19 Screen Requirements, FR-007,
 * FR-027). Read-only list of refunds and their state: waiting for approval,
 * approved, not confirmed yet, or recorded in the ledger. It never shows a
 * refund as paid or succeeded, and it has no approve, process or pay-out
 * action. Disabled in FIRST_SCHOOL_PORTAL_V1: the server then answers the
 * denied or disabled response and the panel says so.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { listRefunds } from './collection-adjustments-api';
import { classifyCollectionError } from './collection-errors';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  MoneyText,
} from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { REFUND_STATE_TEXT, refundDisplayState } from './refund-state';

const REFUND_PANEL_KEY = ['finance-collection', 'refunds'] as const;

const STATE_COLOR = {
  pending: 'default',
  approved: 'info',
  indeterminate: 'warning',
  reconciled: 'success',
  rejected: 'default',
} as const;

export function RefundPanel() {
  const online = useOnlineStatus();
  const refunds = useInfiniteQuery({
    queryKey: REFUND_PANEL_KEY,
    queryFn: ({ pageParam }) => listRefunds(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.meta.hasMore ? last.meta.nextCursor : null),
    retry: false,
    enabled: online,
  });
  const rows = refunds.data?.pages.flatMap((p) => p.data) ?? [];

  return (
    <Paper component="section" variant="outlined" aria-labelledby="refund-panel-title" sx={{ p: 2, mb: 3 }}>
      <Typography id="refund-panel-title" variant="h6" component="h2" sx={{ mb: 1 }}>
        Refunds
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        A refund shows as recorded only after the ledger records it. Approval alone does not
        mean the money has left the school.
      </Typography>
      {!online && (
        <Typography role="status" color="text.secondary">
          Refunds are not shown while you are offline. Nothing is saved or queued.
        </Typography>
      )}
      {online && refunds.isPending && <CollectionLoading label="Loading refunds" />}
      {refunds.isError && (
        <CollectionFailureNotice
          failure={classifyCollectionError(refunds.error, { mutation: false, online })}
          onRetry={() => void refunds.refetch()}
        />
      )}
      {refunds.isSuccess && rows.length === 0 && (
        <CollectionEmpty title="No refunds">No refund has been requested.</CollectionEmpty>
      )}
      {rows.length > 0 && (
        <Table size="small" aria-label="Refunds">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Requested</TableCell>
              <TableCell scope="col">Amount</TableCell>
              <TableCell scope="col">State</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((refund) => {
              const state = refundDisplayState(refund.status);
              const text = REFUND_STATE_TEXT[state];
              return (
                <TableRow key={refund.id}>
                  <TableCell>
                    <Box component="time" dateTime={refund.created_at}>
                      {refund.created_at.slice(0, 10)}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <MoneyText money={{ amount: refund.amount, currency: refund.currency }} variant="body2" />
                  </TableCell>
                  <TableCell>
                    <Chip
                      role="status"
                      aria-label={`Refund state: ${text}`}
                      label={text}
                      color={STATE_COLOR[state]}
                      variant="outlined"
                      size="small"
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
      {refunds.hasNextPage && (
        <Button
          onClick={() => void refunds.fetchNextPage()}
          disabled={refunds.isFetchingNextPage || !online}
          sx={{ ...TARGET_SX, mt: 1 }}
        >
          Show more
        </Button>
      )}
    </Paper>
  );
}
