/**
 * The portal path from a recorded settlement to its next ledger steps:
 * BP-PAYMENT-ALLOCATE-001 (apply it to fees, FR-022) and
 * BP-PAYMENT-REVERSAL-001 (request a reversal, FR-028). Links only: each
 * target screen reads the settlement from the server and the server decides
 * whether the operation is admitted and permitted.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router-dom';
import { TARGET_SX } from './CollectionStates.helpers';
import { allocationPath, reversalPath } from './settlement-paths';

export function SettlementNextSteps({
  settlementId,
  allocate = true,
}: {
  settlementId: string;
  allocate?: boolean;
}) {
  return (
    <Box component="nav" aria-label="Next steps for this payment" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
      {allocate && (
        <Button component={RouterLink} to={allocationPath(settlementId)} variant="contained" sx={TARGET_SX}>
          Apply this payment to fees
        </Button>
      )}
      <Button component={RouterLink} to={reversalPath(settlementId)} variant="outlined" sx={TARGET_SX}>
        Reverse this payment
      </Button>
    </Box>
  );
}
