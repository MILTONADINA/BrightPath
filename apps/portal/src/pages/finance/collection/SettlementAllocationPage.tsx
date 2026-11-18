/**
 * Settlement and allocation (feature 19 Screen Requirements, FR-007). Shows
 * settled, applied and unapplied value exactly as the server computes them;
 * unapplied value is first-class and visible. Allocation is an explicit act:
 * without an approved policy nothing is split automatically.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getSettlement } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import { formatMoney } from './collection-money';
import type { Settlement } from './collection-types';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  CollectionOfflineBanner,
  MoneyText,
} from './CollectionStates';
import { AllocationForm } from './AllocationForm';

const STATE_TEXT: Record<string, string> = {
  settled: 'Settled in the school ledger',
  accepted: 'Received, not yet confirmed in the ledger',
  indeterminate: 'Reconciliation pending',
};

function SettlementSummary({ settlement }: { settlement: Settlement }) {
  const hasUnapplied = !/^0+(\.0+)?$/.test(settlement.unallocated.amount.trim());
  return (
    <Box component="section" aria-labelledby="settlement-summary-title" sx={{ mb: 3 }}>
      <Typography id="settlement-summary-title" variant="h6" component="h2">
        Payment summary
      </Typography>
      <Typography role="status" sx={{ mb: 1 }}>
        Status: {STATE_TEXT[settlement.state] ?? 'Status unavailable'}
      </Typography>
      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', columnGap: 2, rowGap: 0.5, m: 0 }}>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Received</Typography>
        <Box component="dd" sx={{ m: 0 }}><MoneyText money={settlement.settled} /></Box>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Applied to fees</Typography>
        <Box component="dd" sx={{ m: 0 }}><MoneyText money={settlement.allocated} /></Box>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Not yet applied</Typography>
        <Box component="dd" sx={{ m: 0 }}><MoneyText money={settlement.unallocated} /></Box>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Payer</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{settlement.payer_text ?? 'Not recorded'}</Typography>
        <Typography component="dt" sx={{ fontWeight: 600 }}>Receipt reference</Typography>
        <Typography component="dd" sx={{ m: 0 }}>{settlement.receipt_reference ?? 'Not recorded'}</Typography>
      </Box>
      {hasUnapplied && (
        <Alert severity="info" role="status" sx={{ mt: 2 }}>
          {formatMoney(settlement.unallocated)} received and not yet applied to a fee.
        </Alert>
      )}
    </Box>
  );
}

export default function SettlementAllocationPage() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const { settlementId } = useParams<{ settlementId: string }>();
  const key = ['finance-collection', 'settlement', settlementId] as const;
  const settlement = useQuery({
    queryKey: key,
    queryFn: () => getSettlement(settlementId as string),
    enabled: Boolean(settlementId),
    retry: false,
  });

  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Apply a payment to fees
      </Typography>
      <CollectionOfflineBanner online={online} />
      <Paper variant="outlined" sx={{ p: 2 }}>
        {!settlementId && (
          <CollectionEmpty title="No payment chosen">Open a recorded payment to apply it to fees.</CollectionEmpty>
        )}
        {settlementId && settlement.isPending && <CollectionLoading label="Loading payment" />}
        {settlement.isError && (
          <CollectionFailureNotice
            failure={classifyCollectionError(settlement.error, { mutation: false, online })}
            onRetry={() => void settlement.refetch()}
          />
        )}
        {settlement.isSuccess && (
          <>
            <SettlementSummary settlement={settlement.data} />
            <AllocationForm
              settlement={settlement.data}
              onAllocated={(next) => {
                queryClient.setQueryData(key, next);
                void queryClient.invalidateQueries({ queryKey: key });
              }}
            />
          </>
        )}
      </Paper>
    </Box>
  );
}
