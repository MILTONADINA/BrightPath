/**
 * Provider operations: dispute panel (feature 19 Screen Requirements, FR-007,
 * FR-024). Lists disputes in scope through GET /finance/disputes, opens one
 * through POST /finance/disputes and records an outcome through
 * POST /finance/disputes/:id/resolution. An open dispute holds its amount; it
 * never edits the payment or settlement record. Disabled in
 * FIRST_SCHOOL_PORTAL_V1: the server answers denied or disabled.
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
import { Fragment, useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { listDisputes } from './collection-adjustments-api';
import { classifyCollectionError } from './collection-errors';
import type { DisputeStatus } from './collection-types';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  MoneyText,
} from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { DisputeOpenForm, DisputeResolveForm } from './DisputeForms';

const DISPUTE_PANEL_KEY = ['finance-collection', 'disputes'] as const;

const DISPUTE_STATUS_TEXT: Record<DisputeStatus, string> = {
  open: 'Open, amount held',
  upheld: 'Upheld',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export function DisputePanel() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);
  const disputes = useInfiniteQuery({
    queryKey: DISPUTE_PANEL_KEY,
    queryFn: ({ pageParam }) => listDisputes(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
    enabled: online,
  });
  const rows = disputes.data?.pages.flatMap((p) => p.data) ?? [];
  const lastPage = disputes.data?.pages[disputes.data.pages.length - 1];
  const refresh = () => void queryClient.invalidateQueries({ queryKey: DISPUTE_PANEL_KEY });
  const denied =
    disputes.isError &&
    ['denied', 'disabled'].includes(classifyCollectionError(disputes.error, { mutation: false, online }).kind);

  return (
    <Paper component="section" variant="outlined" aria-labelledby="dispute-panel-title" sx={{ p: 2, mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
        <Typography id="dispute-panel-title" variant="h6" component="h2">
          Disputes
        </Typography>
        {!denied && (
          <Button
            onClick={() => setOpening((v) => !v)}
            aria-expanded={opening}
            disabled={!online}
            sx={TARGET_SX}
          >
            {opening ? 'Close form' : 'Open a dispute'}
          </Button>
        )}
      </Box>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        An open dispute holds the disputed amount. It never changes the payment record.
      </Typography>
      {!online && (
        <Typography role="status" color="text.secondary">
          Disputes are not shown while you are offline. Nothing is saved or queued.
        </Typography>
      )}
      {opening && online && (
        <DisputeOpenForm
          onDone={() => {
            setOpening(false);
            refresh();
          }}
        />
      )}
      {online && disputes.isPending && <CollectionLoading label="Loading disputes" />}
      {disputes.isError && (
        <CollectionFailureNotice
          failure={classifyCollectionError(disputes.error, { mutation: false, online })}
          onRetry={() => void disputes.refetch()}
        />
      )}
      {disputes.isSuccess && rows.length === 0 && (
        <CollectionEmpty title="No disputes">No dispute has been opened.</CollectionEmpty>
      )}
      {rows.length > 0 && (
        <Table size="small" aria-label="Disputes">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Payment reference</TableCell>
              <TableCell scope="col">Amount</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((dispute) => (
              <Fragment key={dispute.id}>
                <TableRow>
                  <TableCell>
                    <Box component="code">{dispute.payment_id.slice(0, 8)}</Box>
                  </TableCell>
                  <TableCell>
                    <MoneyText money={{ amount: dispute.amount, currency: dispute.currency }} variant="body2" />
                  </TableCell>
                  <TableCell>
                    <Chip
                      role="status"
                      aria-label={`Dispute status: ${DISPUTE_STATUS_TEXT[dispute.status] ?? 'Unknown'}`}
                      label={DISPUTE_STATUS_TEXT[dispute.status] ?? 'Unknown'}
                      variant="outlined"
                      size="small"
                    />
                  </TableCell>
                  <TableCell>
                    {dispute.status === 'open' && (
                      <Button
                        onClick={() => setResolving(resolving === dispute.id ? null : dispute.id)}
                        aria-expanded={resolving === dispute.id}
                        aria-label={`Record outcome for dispute ${dispute.payment_id.slice(0, 8)}`}
                        disabled={!online}
                        sx={TARGET_SX}
                      >
                        Record outcome
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
                {resolving === dispute.id && (
                  <TableRow>
                    <TableCell colSpan={4}>
                      <DisputeResolveForm
                        dispute={dispute}
                        onCancel={() => setResolving(null)}
                        onDone={() => {
                          setResolving(null);
                          refresh();
                        }}
                      />
                    </TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      )}
      {lastPage && !lastPage.complete && !disputes.hasNextPage && (
        <Typography role="status" color="text.secondary" sx={{ mt: 1 }}>
          The list may be incomplete. Reload to check again.
        </Typography>
      )}
      {disputes.hasNextPage && (
        <Button
          onClick={() => void disputes.fetchNextPage()}
          disabled={disputes.isFetchingNextPage || !online}
          sx={{ ...TARGET_SX, mt: 1 }}
        >
          Show more
        </Button>
      )}
    </Paper>
  );
}
