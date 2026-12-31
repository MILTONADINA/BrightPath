/**
 * Per-item results of one cohort issuance: issued, refused (with its declared
 * reason) or pending. The batch row carries the counts; learners come from the
 * separate item page. "Resume unfinished items" is its own route under a new
 * client intent, so the server continues the frozen cohort and never issues an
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
import { useQuery } from '@tanstack/react-query';
import { listReplacementRefusals } from './fee-replacement-api';
import { ReplacementRefusal } from './ReplacementRefusal';
import { resumeObligationBatch } from './collection-api';
import type { ObligationBatch, ObligationItemPage } from './collection-types';
import { CollectionEmpty, CollectionFailureNotice } from './CollectionStates';
import { TARGET_SX } from './CollectionStates.helpers';
import { batchStatusText, obligationItemText } from './obligation-refusals';
import { useCollectionAction } from './use-collection-action';
import { AdditionalFees } from './AdditionalFees';

export function ObligationBatchResults({
  batch,
  items,
  onChanged,
  onNextPage,
}: {
  batch: ObligationBatch;
  items: ObligationItemPage;
  onChanged: () => void;
  onNextPage?: () => void;
}) {
  const resume = useCollectionAction((intentId) =>
    resumeObligationBatch(intentId, batch.id),
    [batch.organization_id,batch.id],
  );
  const unrecorded = items.data.some((row) => row.refusal_reason === 'unrecorded_fee_replacement');
  // Needs the fee drafting permission; without it the row keeps its own text.
  const refused = useQuery({
    queryKey: ['finance-collection', 'obligation-batch', batch.id, 'replacements'],
    queryFn: () => listReplacementRefusals(batch.id),
    enabled: unrecorded,
    retry: false,
  });
  const severity = batch.counts.pending === 0 ? 'success' : 'warning';

  return (
    <Box component="section" aria-labelledby="batch-results-title">
      <Typography id="batch-results-title" variant="h6" component="h2">
        Issuance results for fee version {batch.fee_policy_version_id}
      </Typography>
      <Typography variant="subtitle2">{batch.school_name}</Typography>
      <Alert severity={severity} role="status" aria-live="polite" sx={{ my: 1 }}>
        {batchStatusText(batch.status)}
        <Box component="span" sx={{ display: 'block' }}>
          Learners in list: {batch.item_count}. Issued: {batch.counts.issued}. Not issued:{' '}
          {batch.counts.refused}. Not finished: {batch.counts.pending}.
        </Box>
        <Box component="span" sx={{ display: 'block' }}>
          Issued {batch.issue_date}, due {batch.due_date}.
        </Box>
      </Alert>
      {resume.failure && (
        <CollectionFailureNotice
          failure={resume.failure}
          onRetry={resume.failure.kind === 'indeterminate' ? () => void resume.execute().then(onChanged) : undefined}
        />
      )}
      {batch.counts.pending > 0 && (
        <Button
          variant="contained"
          disabled={!resume.online || resume.phase === 'running'}
          onClick={() => void resume.execute().then((r) => r && onChanged())}
          sx={{ ...TARGET_SX, mb: 2 }}
        >
          {resume.phase === 'running' ? 'Resuming…' : `Resume ${batch.counts.pending} unfinished items`}
        </Button>
      )}
      {unrecorded && <AdditionalFees />}
      {items.data.length === 0 ? (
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
            {items.data.map((item) => (
              <TableRow key={item.id}>
                <TableCell>{item.student_id}</TableCell>
                <TableCell>
                  {item.amount && item.currency
                    ? `${item.currency} ${item.amount}`
                    : 'No amount'}
                </TableCell>
                <TableCell>
                  {obligationItemText(item)}
                  {item.refusal_reason === 'unrecorded_fee_replacement' && (
                    <ReplacementRefusal
                      school={batch.organization_id}
                      year={batch.academic_year_id}
                      refusal={refused.data?.find((row) => row.item_id === item.id)}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {!items.complete && items.next_cursor !== null && onNextPage && (
        <Button onClick={onNextPage} sx={{ ...TARGET_SX, mt: 1 }}>
          Show next learners
        </Button>
      )}
    </Box>
  );
}
