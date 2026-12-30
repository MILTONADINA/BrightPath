/**
 * Provider operations operator screen (feature 19 Screen Requirements, US-19.8
 * portal half, FR-013). Lists provider intents the server still reports as
 * indeterminate and lets a narrowly privileged operator reconcile each one.
 * There is no initiate, pay, retry-charge or refund action here; the refund
 * panel is read-only and the dispute panel only opens and resolves disputes
 * (FR-007, FR-024, FR-027). The
 * operation is disabled in FIRST_SCHOOL_PORTAL_V1, so today the server
 * answers the disabled-operation response and the screen shows "Not enabled".
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { listIndeterminateIntents } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  CollectionOfflineBanner,
} from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { ProviderIntentRow } from './ProviderIntentRow';
import { DisputePanel } from './DisputePanel';
import { RefundPanel } from './RefundPanel';

const KEY = ['finance-collection', 'indeterminate-intents'] as const;

export default function ProviderOperationsPage() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const intents = useInfiniteQuery({
    queryKey: KEY,
    queryFn: ({ pageParam }) => listIndeterminateIntents(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
  });
  const rows = intents.data?.pages.flatMap((p) => p.items) ?? [];
  const lastPage = intents.data?.pages[intents.data.pages.length - 1];

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Payments waiting for reconciliation
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        These payments were started but the provider has not given a final answer. Checking the
        status never charges the payer again, and the amount stays reserved until the provider
        answers.
      </Typography>
      <CollectionOfflineBanner online={online} />
      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        {intents.isPending && <CollectionLoading label="Loading payments waiting for reconciliation" />}
        {intents.isError && (
          <CollectionFailureNotice
            failure={classifyCollectionError(intents.error, { mutation: false, online })}
            onRetry={() => void intents.refetch()}
          />
        )}
        {intents.isSuccess && rows.length === 0 && (
          <CollectionEmpty title="Nothing waiting">No payment is waiting for reconciliation.</CollectionEmpty>
        )}
        {rows.length > 0 && (
          <Table size="small" aria-label="Payments waiting for reconciliation">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Reference</TableCell>
                <TableCell scope="col">Amount reserved</TableCell>
                <TableCell scope="col">Started</TableCell>
                <TableCell scope="col">Status</TableCell>
                <TableCell scope="col">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((intent) => (
                <ProviderIntentRow
                  key={intent.id}
                  intent={intent}
                  onReconciled={(result) => {
                    if (result.conclusive) void queryClient.invalidateQueries({ queryKey: KEY });
                  }}
                />
              ))}
            </TableBody>
          </Table>
        )}
        {lastPage && !lastPage.complete && !intents.hasNextPage && (
          <Typography role="status" color="text.secondary" sx={{ mt: 1 }}>
            The list may be incomplete. Reload to check again.
          </Typography>
        )}
        {intents.hasNextPage && (
          <Button
            onClick={() => void intents.fetchNextPage()}
            disabled={intents.isFetchingNextPage}
            sx={{ ...TARGET_SX, mt: 1 }}
          >
            Show more
          </Button>
        )}
      </Paper>
      <Box sx={{ mt: 3 }}>
        <RefundPanel />
        <DisputePanel />
      </Box>
    </Box>
  );
}
