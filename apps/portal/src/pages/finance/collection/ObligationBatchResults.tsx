/**
 * Per-item results of one cohort issuance: issued, refused (with reason) or
 * unfinished. "Resume unfinished items" re-sends the batch's own intent_id,
 * so the server continues the frozen cohort and version and never issues an
 * item twice (BP-BLUEPRINT-0254).
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { issueObligationBatch } from './collection-api';
import type { ObligationBatch } from './collection-types';
import { CollectionEmpty, CollectionFailureNotice, MoneyText, TARGET_SX } from './CollectionStates';
import { batchStatusText, obligationItemText } from './obligation-refusals';
import { useCollectionAction } from './use-collection-action';

export function ObligationBatchResults({
  batch,
  onChanged,
  onNextPage,
}: {
  batch: ObligationBatch;
  onChanged: () => void;
  onNextPage?: () => void;
}) {
  // The batch's own intent, not a new one: resumption is the same operation.
  const resume = useCollectionAction(() => issueObligationBatch(batch.intent_id, batch.fee_version_id));
  const severity = batch.status === 'complete' ? 'success' : 'warning';

  return (
    <Box component="section" aria-labelledby="batch-results-title">
      <Typography id="batch-results-title" variant="h6" component="h2">
        Issuance results for fee version {batch.fee_version_number}
      </Typography>
      <Alert severity={severity} role="status" aria-live="polite" sx={{ my: 1 }}>
        {batchStatusText(batch.status, batch.resumed)}
        <Box component="span" sx={{ display: 'block' }}>
          Learners in list: {batch.cohort_size}. Issued: {batch.issued_count}. Not issued:{' '}
          {batch.refused_count}. Not finished: {batch.unfinished_count}.
        </Box>
      </Alert>
      {resume.failure && (
        <CollectionFailureNotice
          failure={resume.failure}
          onRetry={resume.failure.kind === 'indeterminate' ? () => void resume.execute().then(onChanged) : undefined}
        />
      )}
      {batch.unfinished_count > 0 && batch.status !== 'running' && (
        <Button
          variant="contained"
          disabled={!resume.online || resume.phase === 'running'}
          onClick={() => void resume.execute().then((r) => r && onChanged())}
          sx={{ ...TARGET_SX, mb: 2 }}
        >
          {resume.phase === 'running' ? 'Resuming…' : `Resume ${batch.unfinished_count} unfinished items`}
        </Button>
      )}
      {batch.items.items.length === 0 ? (
        <CollectionEmpty title="No learner results yet" />
      ) : (
        <Table size="small" aria-label="Issuance result for each learner">
          <TableHead>
            <TableRow>
              <TableCell scope="col">Learner</TableCell>
              <TableCell scope="col">Amount</TableCell>
              <TableCell scope="col">Result</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {batch.items.items.map((item) => (
              <TableRow key={item.item_intent_id}>
                <TableCell>{item.learner_display_name}</TableCell>
                <TableCell>
                  {item.amount ? <MoneyText money={item.amount} variant="body2" /> : 'No amount'}
                </TableCell>
                <TableCell>{obligationItemText(item)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {!batch.items.complete && batch.items.next_cursor && onNextPage && (
        <Button onClick={onNextPage} sx={{ ...TARGET_SX, mt: 1 }}>
          Show next learners
        </Button>
      )}
    </Box>
  );
}
