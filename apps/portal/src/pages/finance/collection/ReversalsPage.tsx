/**
 * Payment reversal (feature 19 FR-028, BP-PAYMENT-REVERSAL-001, US-19.9
 * portal half). The preparer requests one manual reversal of one settlement;
 * a different finance approver applies or rejects it from the queue below.
 * The settlement may be preselected with `?settlement=<id>` from the
 * settlement screen. Online-only: offline, nothing is sent or queued.
 */
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { CollectionOfflineBanner } from './CollectionStates';
import { ReversalQueue } from './ReversalQueue';
import { REVERSAL_QUEUE_KEY } from './collection-reversal-api';
import { ReversalRequestForm } from './ReversalRequestForm';

export default function ReversalsPage() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const settlementId = params.get('settlement') ?? '';
  return (
    <Box sx={{ maxWidth: 'lg', mx: 'auto', px: 2, py: 3 }}>
      <Typography variant="h4" component="h1" sx={{ mb: 1 }}>
        Reverse a payment
      </Typography>
      <CollectionOfflineBanner online={online} />
      <Paper variant="outlined" sx={{ p: 2 }}>
        <ReversalRequestForm
          initialSettlementId={settlementId}
          onRequested={() => {
            void queryClient.invalidateQueries({ queryKey: REVERSAL_QUEUE_KEY });
          }}
        />
        <ReversalQueue />
      </Paper>
    </Box>
  );
}
