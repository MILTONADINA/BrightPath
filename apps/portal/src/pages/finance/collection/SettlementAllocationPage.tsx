/**
 * Settlement and allocation (feature 19 Screen Requirements, FR-007, US-19.4
 * portal half). Reads the recorded settlement fact and its allocation page;
 * the ledger summary in that page is the only source of the settled, applied
 * and unapplied values, so the portal never derives them by subtraction.
 * Allocation is an explicit act on named obligations.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getSettlement, listSettlementAllocations } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import { formatCollectionMoney } from './collection-money';
import type { AllocationPage, Settlement, SettlementSummary } from './collection-types';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  CollectionOfflineBanner,
  MoneyText,
} from './CollectionStates';
import { AllocationForm } from './AllocationForm';
import { SettlementNextSteps } from './SettlementNextSteps';

const amount = (value: string, currency: string) => ({ amount: value, currency });

function SettlementSummaryView({
  settlement,
  summary,
}: {
  settlement: Settlement;
  summary: SettlementSummary;
}) {
  const hasUnapplied = !/^0+(\.0+)?$/.test(summary.unallocated.trim());
  return (
    <Box component="section" aria-labelledby="settlement-summary-title" sx={{ mb: 3 }}>
      <Typography id="settlement-summary-title" variant="h6" component="h2">
        Payment summary
      </Typography>
      <Typography role="status" sx={{ mb: 1 }}>
        Status:{' '}
        {summary.is_settled
          ? 'Settled in the school ledger'
          : `Reconciliation pending (${summary.state})`}
      </Typography>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5, m: 0 }}>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Received</Typography>
        <Box component="dd" sx={{ m: 0 }}>
          <MoneyText money={amount(summary.amount, summary.currency)} />
        </Box>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Applied to fees</Typography>
        <Box component="dd" sx={{ m: 0 }}>
          <MoneyText money={amount(summary.allocated, summary.currency)} />
        </Box>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Not yet applied</Typography>
        <Box component="dd" sx={{ m: 0 }}>
          <MoneyText money={amount(summary.unallocated, summary.currency)} />
        </Box>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Payer</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{settlement.payer_text ?? settlement.payer_ref}</Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Receipt reference</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{settlement.reference}</Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Recorded</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{settlement.captured_on} ({settlement.kind})</Typography>
      </Box>
      {hasUnapplied && (
        <Alert severity="info" role="status" sx={{ mt: 2 }}>
          {formatCollectionMoney(amount(summary.unallocated, summary.currency))} received and not yet
          applied to a fee.
        </Alert>
      )}
    </Box>
  );
}

function AllocationFacts({ page }: { page: AllocationPage }) {
  return (
    <Box component="section" aria-labelledby="allocation-facts-title" sx={{ mb: 3 }}>
      <Typography id="allocation-facts-title" variant="h6" component="h3">
        Applied allocations
      </Typography>
      {page.data.length === 0 ? (
        <CollectionEmpty title="Nothing applied yet">
          Choose a fee below to apply part of this payment.
        </CollectionEmpty>
      ) : (
        <Table size="small" aria-label="Allocation facts">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Fee</TableCell>
              <TableCell scope="col">Amount</TableCell>
              <TableCell scope="col">Kind</TableCell>
              <TableCell scope="col">Recorded</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {page.data.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.obligation_id}</TableCell>
                <TableCell>{formatCollectionMoney({ amount: row.amount, currency: row.currency })}</TableCell>
                <TableCell>{row.kind === 'unwind' ? 'Unwound' : 'Applied'}</TableCell>
                <TableCell>
                  <Box component="time" dateTime={row.created_at}>
                    {new Date(row.created_at).toLocaleString()}
                  </Box>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  );
}

export default function SettlementAllocationPage() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const { settlementId } = useParams<{ settlementId: string }>();
  const id = settlementId ?? '';
  const settlement = useQuery({
    queryKey: ['finance-collection', 'settlement', id],
    queryFn: () => getSettlement(id),
    enabled: Boolean(id),
    retry: false,
  });
  const allocations = useQuery({
    queryKey: ['finance-collection', 'settlement', id, 'allocations'],
    queryFn: () => listSettlementAllocations(id, null),
    enabled: Boolean(id),
    retry: false,
  });

  const failure = settlement.isError
    ? classifyCollectionError(settlement.error, { mutation: false, online })
    : allocations.isError
      ? classifyCollectionError(allocations.error, { mutation: false, online })
      : null;

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Apply a payment to fees
      </Typography>
      <CollectionOfflineBanner online={online} />
      <Paper variant="outlined" sx={{ p: 2 }}>
        {!id && (
          <CollectionEmpty title="No payment chosen">Open a recorded payment to apply it to fees.</CollectionEmpty>
        )}
        {id && (settlement.isPending || allocations.isPending) && <CollectionLoading label="Loading payment" />}
        {failure && (
          <CollectionFailureNotice
            failure={failure}
            onRetry={() => {
              if (settlement.isError) void settlement.refetch();
              if (allocations.isError) void allocations.refetch();
            }}
          />
        )}
        {settlement.isSuccess && allocations.isSuccess && (
          <>
            <SettlementSummaryView settlement={settlement.data} summary={allocations.data.settlement} />
            <AllocationFacts page={allocations.data} />
            <SettlementNextSteps settlementId={settlement.data.id} allocate={false} />
            <AllocationForm
              settlement={settlement.data}
              summary={allocations.data.settlement}
              onAllocated={() => {
                void queryClient.invalidateQueries({ queryKey: ['finance-collection', 'settlement', id] });
              }}
            />
          </>
        )}
      </Paper>
    </Box>
  );
}
