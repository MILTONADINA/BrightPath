/**
 * FR-028 (BP-PAYMENT-REVERSAL-001) approval queue: the requested reversals in
 * the caller's scope (GET /finance/reversals?status=requested) with an Apply
 * and a Reject decision per row (POST /finance/reversals/:id/decision). The
 * server refuses a decision by the requester (403) and a second decision
 * (409); the screen reports that answer and never infers an outcome.
 */
import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  decideReversal,
  listReversals,
  REVERSAL_QUEUE_KEY,
  type ReversalDecision,
  type ReversalRecord,
} from './collection-reversal-api';
import { classifyCollectionError } from './collection-errors';
import {
  CollectionEmpty,
  CollectionFailureNotice,
  CollectionLoading,
  MoneyText,
} from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { useCollectionAction } from './use-collection-action';

function DecisionRow({
  row,
  onDecided,
}: {
  row: ReversalRecord;
  onDecided: (decided: ReversalRecord) => void;
}) {
  // A ref, not state: the action reads the decision at the moment it runs.
  const decision = useRef<ReversalDecision | null>(null);
  const action = useCollectionAction((intentId) =>
    decideReversal(intentId, row.id, decision.current ?? 'reject'),
  );
  const decide = async (next: ReversalDecision) => {
    // A different decision is a different request: drop any kept intent.
    if (decision.current !== next && action.phase === 'failed') action.abandon();
    decision.current = next;
    const result = await action.execute();
    if (result) onDecided(result);
  };
  const busy = action.phase === 'running';
  return (
    <TableRow>
      <TableCell>{row.settlement_id ?? 'None'}</TableCell>
      <TableCell>
        <MoneyText money={{ amount: row.amount, currency: row.currency }} variant="body2" />
      </TableCell>
      <TableCell>{row.status}</TableCell>
      <TableCell>
        {action.failure && <CollectionFailureNotice failure={action.failure} />}
        {action.phase === 'succeeded' && action.result ? (
          <Alert severity="success" role="status">Recorded: {action.result.status}</Alert>
        ) : (
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="contained"
              disabled={!action.online || busy}
              onClick={() => void decide('apply')}
              sx={TARGET_SX}
              aria-label={`Apply reversal ${row.id}`}
            >
              Apply
            </Button>
            <Button
              variant="outlined"
              disabled={!action.online || busy}
              onClick={() => void decide('reject')}
              sx={TARGET_SX}
              aria-label={`Reject reversal ${row.id}`}
            >
              Reject
            </Button>
          </Box>
        )}
      </TableCell>
    </TableRow>
  );
}

export function ReversalQueue() {
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const queue = useQuery({
    queryKey: REVERSAL_QUEUE_KEY,
    queryFn: () => listReversals('requested', null),
    retry: false,
  });
  // The queue lists only requested reversals, so a decided row leaves it on the
  // refetch; the outcome is kept here so the approver still sees what was recorded.
  const [outcome, setOutcome] = useState<ReversalRecord | null>(null);
  const decided = (record: ReversalRecord) => {
    setOutcome(record);
    void queryClient.invalidateQueries({ queryKey: REVERSAL_QUEUE_KEY });
  };

  return (
    <Box component="section" aria-labelledby="reversal-queue-title" sx={{ mt: 4 }}>
      <Typography id="reversal-queue-title" variant="h6" component="h2" sx={{ mb: 1 }}>
        Waiting for a decision
      </Typography>
      {outcome && (
        <Alert severity="success" role="status" sx={{ mb: 2 }}>
          Decision recorded for settlement {outcome.settlement_id ?? 'None'}: {outcome.status}
        </Alert>
      )}
      {queue.isPending && <CollectionLoading label="Loading reversals" />}
      {queue.isError && (
        <CollectionFailureNotice
          failure={classifyCollectionError(queue.error, { mutation: false, online })}
          onRetry={() => void queue.refetch()}
        />
      )}
      {queue.isSuccess && queue.data.data.length === 0 && (
        <CollectionEmpty title="No reversals waiting">Requested reversals appear here.</CollectionEmpty>
      )}
      {queue.isSuccess && queue.data.data.length > 0 && (
        <Table size="small" aria-label="Requested reversals">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Settlement</TableCell>
              <TableCell scope="col">Amount</TableCell>
              <TableCell scope="col">Status</TableCell>
              <TableCell scope="col">Decision</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {queue.data.data.map((row) => (
              <DecisionRow key={row.id} row={row} onDecided={decided} />
            ))}
          </TableBody>
        </Table>
      )}
      {queue.isSuccess && !queue.data.complete && (
        <Typography role="status" color="text.secondary" sx={{ mt: 1 }}>
          More reversals are waiting than are shown here. Decide these first, then reload.
        </Typography>
      )}
    </Box>
  );
}
