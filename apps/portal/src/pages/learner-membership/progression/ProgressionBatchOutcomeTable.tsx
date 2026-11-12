/**
 * Per-item outcomes of a progression batch (FR-010, FR-013; US-22.5). Every item keeps its
 * own outcome in words: done, needs attention (with the reason class) or not run. Nothing is
 * defaulted for the remainder of an interrupted batch, and no item is labelled by the
 * learner ("failed student"); the outcome describes the record.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { ProgressionBatch } from '@/lib/api/learner-membership/progression';
import { batchItemOutcomeLabel, batchReasonLabel, batchStatusLabel, batchSummary, BATCH_NO_INVOICE_NOTICE } from '../progression-copy';
import { WRAP_SX } from './ProgressionStateViews';

export function batchHasUnrunItems(batch: ProgressionBatch): boolean {
  return batch.counts.not_applied > 0 || batch.items.some((item) => item.outcome === null);
}

export function ProgressionBatchOutcomeTable({ batch }: { batch: ProgressionBatch }) {
  const unrun = batchHasUnrunItems(batch);
  return (
    <Box component="section" aria-labelledby={`batch-${batch.id}-outcomes`}>
      <Typography id={`batch-${batch.id}-outcomes`} variant="h6" component="h2">Outcome of each item</Typography>
      <Typography role="status" aria-live="polite" sx={{ mt: 1, fontWeight: 600 }} data-batch-status={batch.status}>
        {batchStatusLabel(batch.status)} {batchSummary(batch.counts)}
      </Typography>
      {unrun ? (
        <Alert severity="warning" role="status" sx={{ my: 1 }} data-state="partial">
          Items marked "Not run" were not applied. Resuming runs only those items, under the same
          references, so nothing already applied is applied again.
        </Alert>
      ) : null}
      {batch.invoices_created > 0 ? (
        <Alert severity="error" role="alert" sx={{ my: 1 }}>
          The server reported {batch.invoices_created} invoice(s) for this batch. A batch must not create invoices.
          Report this to support with the batch reference {batch.id}.
        </Alert>
      ) : (
        <Typography variant="body2" sx={{ my: 1 }}>No invoices were created. {BATCH_NO_INVOICE_NOTICE}</Typography>
      )}
      <TableContainer>
        <Table size="small" aria-label="Batch item outcomes">
          <TableHead>
            <TableRow>
              <TableCell>Decision reference</TableCell>
              <TableCell>Outcome</TableCell>
              <TableCell>What happened</TableCell>
              <TableCell>Membership created</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {batch.items.map((item) => (
              <TableRow key={item.item_intent_id} data-outcome={item.outcome ?? 'not_run'}>
                <TableCell sx={WRAP_SX}>{item.decision_id}</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{batchItemOutcomeLabel(item.outcome)}</TableCell>
                <TableCell>
                  {item.outcome === 'failed'
                    ? batchReasonLabel(item.outcome_reason ?? 'refused')
                    : item.outcome === null ? 'Not applied yet' : item.outcome_reason ? batchReasonLabel(item.outcome_reason) : 'Applied once'}
                </TableCell>
                <TableCell sx={WRAP_SX}>{item.effect_id ?? 'None'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
