/**
 * One progression batch (FR-010, FR-013; US-22.5): per-item outcomes and, after an
 * interruption, a resume that shows what was and was not applied. Resume re-runs only the
 * items without an outcome, under the item identities the server stored; the portal sends
 * no item list, so nothing can be defaulted or applied twice. A lost answer is retried
 * online under the same intent (FR-006).
 */
import { Link as RouterLink, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormHelperText from '@mui/material/FormHelperText';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import {
  PROGRESSION_UUID_PATTERN,
  getProgressionBatch,
  resumeProgressionBatch,
  type ProgressionBatch,
} from '@/lib/api/learner-membership/progression';
import { batchSummary, PROGRESSION_ROUTES } from '../progression-copy';
import { ProgressionBatchOutcomeTable } from './ProgressionBatchOutcomeTable';
import { batchHasUnrunItems } from './ProgressionBatchOutcomeTable.helpers';
import {
  ProgressionActionFailure,
  ProgressionFailureView,
  ProgressionLoading,
  ProgressionOfflineBanner,
} from './ProgressionStateViews';
import { TARGET_SX } from './ProgressionStateViews.helpers';
import { useProgressionAction, useProgressionLoad } from './useProgressionRequest';

export function ProgressionBatchDetailPage() {
  const { batchId = '' } = useParams<{ batchId: string }>();
  const online = useOnlineStatus();
  const load = useProgressionLoad(`batch|${batchId}`, () =>
    PROGRESSION_UUID_PATTERN.test(batchId)
      ? getProgressionBatch(batchId)
      : Promise.reject({ response: { status: 404, data: null } }),
  );
  const resume = useProgressionAction((body: { batch_id: string }, intentId: string) =>
    resumeProgressionBatch(body.batch_id, intentId),
  );
  const shown: ProgressionBatch | null = resume.result ?? load.data;
  const before = load.data;

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h4" component="h1">Progression batch</Typography>
      <Link component={RouterLink} to={PROGRESSION_ROUTES.batches}>All batches</Link>
      <Box sx={{ mt: 2 }}><ProgressionOfflineBanner online={online} /></Box>

      {load.status === 'loading' ? <ProgressionLoading label="Loading the batch…" /> : null}
      {load.status === 'failed' ? <ProgressionFailureView failure={load.failure} onRetry={load.reload} /> : null}

      {shown ? (
        <>
          {resume.status === 'succeeded' && before ? (
            <Alert severity="success" role="status" data-state="resumed" sx={{ my: 2 }}>
              Resumed. Before: {batchSummary(before.counts)} Now: {batchSummary(shown.counts)}
            </Alert>
          ) : null}
          <ProgressionBatchOutcomeTable batch={shown} />
          {batchHasUnrunItems(shown) ? (
            <Box component="section" aria-labelledby="resume-heading" sx={{ mt: 3 }}>
              <Typography id="resume-heading" variant="h6" component="h2">Resume this batch</Typography>
              <Typography variant="body2">
                {shown.counts.not_applied} item(s) have not run. Resume runs only those. Items already
                done or needing attention are left as they are.
              </Typography>
              <ProgressionActionFailure action={resume} onReload={load.reload} />
              <Button
                variant="contained"
                sx={{ mt: 1, ...TARGET_SX }}
                disabled={!online || resume.status === 'sending'}
                onClick={() => void (resume.locked ? resume.retry() : resume.submit({ batch_id: shown.id }))}
              >
                {resume.status === 'sending' ? 'Resuming…' : resume.locked ? 'Retry the same request' : 'Resume items not run'}
              </Button>
              {!online ? <FormHelperText>Offline: nothing can be sent and nothing is queued.</FormHelperText> : null}
            </Box>
          ) : (
            <Typography role="status" sx={{ mt: 2 }} data-state="complete">Every item has an outcome. There is nothing to resume.</Typography>
          )}
        </>
      ) : null}
    </Box>
  );
}

export default ProgressionBatchDetailPage;
