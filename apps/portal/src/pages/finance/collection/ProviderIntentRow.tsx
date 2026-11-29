/**
 * One still-indeterminate provider intent with a "Check status with the
 * provider" (reconcile) action. Reconciling only asks the server to resolve
 * the existing intent from authoritative provider status; it never starts a
 * new or repeated charge, and this row offers no such action (US-19.8).
 * A lost reconcile response keeps the same intent and shows "reconciliation
 * pending", never success or failure.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TableCell from '@mui/material/TableCell';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { reconcileIntent } from './collection-api';
import type { ProviderIntent, ReconcileResult } from './collection-types';
import { CollectionFailureNotice, MoneyText } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { PaymentStatusIndicator } from './PaymentStatusIndicator';
import { useCollectionAction } from './use-collection-action';

function shortRef(id: string): string {
  return id.length > 8 ? `…${id.slice(-8)}` : id;
}

export function ProviderIntentRow({
  intent,
  onReconciled,
}: {
  intent: ProviderIntent;
  onReconciled: (result: ReconcileResult) => void;
}) {
  const action = useCollectionAction((intentId) => reconcileIntent(intentId, intent.id));
  const shown = action.result?.intent ?? intent;
  const transport = action.failure?.kind === 'indeterminate' ? 'lost_response' : 'ok';

  const run = async () => {
    const result = await action.execute();
    if (result) onReconciled(result);
  };

  return (
    <TableRow>
      <TableCell>
        <Typography variant="body2" component="span" aria-label={`Payment reference ending ${shortRef(intent.id)}`}>
          {shortRef(intent.id)}
        </Typography>
      </TableCell>
      <TableCell>
        <MoneyText money={shown.reserved} variant="body2" />
      </TableCell>
      <TableCell>
        <Box component="time" dateTime={shown.created_at}>
          {new Date(shown.created_at).toLocaleString()}
        </Box>
      </TableCell>
      <TableCell>
        <PaymentStatusIndicator
          serverState={shown.state}
          ledgerSettlementId={shown.ledger_settlement_id}
          transport={transport}
          showGuidance={false}
        />
        {action.result && !action.result.conclusive && (
          <Typography variant="body2" role="status" sx={{ mt: 0.5 }}>
            The provider has not given a final answer yet. The amount stays reserved.
          </Typography>
        )}
        {action.failure && action.failure.kind !== 'indeterminate' && (
          <CollectionFailureNotice failure={action.failure} />
        )}
        {action.failure?.kind === 'indeterminate' && (
          <Typography variant="body2" role="status" sx={{ mt: 0.5 }}>
            We could not confirm the check. Check again; it repeats the same check and never
            charges again.
          </Typography>
        )}
      </TableCell>
      <TableCell>
        <Button
          variant="outlined"
          onClick={() => void run()}
          disabled={!action.online || action.phase === 'running' || shown.state !== 'indeterminate'}
          aria-label={`Check status with the provider for payment ending ${shortRef(intent.id)}`}
          sx={TARGET_SX}
        >
          {action.phase === 'running' ? 'Checking…' : 'Check status'}
        </Button>
      </TableCell>
    </TableRow>
  );
}
