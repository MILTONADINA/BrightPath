import { useCallback, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  issueResearchResult,
  type ResearchIssueResultBody,
  type ResearchResult,
} from '@/lib/api/university/research-examination';
import { useExaminationSubmit } from './useExaminationSubmit';
import { LIMITS, nonBlank } from './examination-form';
import { ReasonListField, type ReasonEntry } from './ReasonListField';
import { reasonsComplete } from './ReasonListField.helpers';
import { ExaminationFailureAlert, ExaminationStatusChip } from './ExaminationFeedback';
import { usePagedRows } from '../research-approvals/usePagedRows';
import { fetchActRecords, type ActChoice } from '@/lib/api/university/research-acts';
import { awardProjectionText } from './ResultIssuancePanel.helpers';

interface Props {
  school: string;
  projectId: string;
  online: boolean;
}

type Body = Omit<ResearchIssueResultBody, 'intent_id'>;

export const NOT_GRADUATION_NOTICE =
  'Issuing this research result does not by itself grant graduation or any award. Graduation uses this result only where the approved programme rule says so.';

/**
 * FR-016 / US-77.9: the graduate board issues an immutable research result with
 * source-bound reasons. The result never grants graduation; the award projection
 * the backend records is shown in plain language.
 */
export function ResultIssuancePanel({ school, projectId, online }: Props) {
  const [outcome, setOutcome] = useState('');
  const [reasons, setReasons] = useState<ReasonEntry[]>([{ text: '', source_ref: '' }]);
  const [confirming, setConfirming] = useState(false);
  const sources = usePagedRows<ActChoice>(
    ['research-act', school, projectId, 'source'],
    (cursor) => fetchActRecords(school, projectId, 'source', cursor),
  );

  const send = useCallback(
    (intentId: string, body: Body) => issueResearchResult(projectId, { intent_id: intentId, ...body }),
    [projectId],
  );
  const mutation = useExaminationSubmit<Body, ResearchResult>(send);

  const valid = nonBlank(outcome, LIMITS.outcomeLabel) && reasonsComplete(reasons, LIMITS.reason, LIMITS.sourceRef);
  const canSubmit = online && valid && !mutation.submitting && !mutation.locked;
  const issued = mutation.status === 'succeeded' ? mutation.result : null;

  const confirm = () => {
    setConfirming(false);
    void mutation.submit({
      outcome_label: outcome.trim(),
      reasons: reasons.map((reason) => ({ text: reason.text.trim(), source_ref: reason.source_ref.trim() })),
    });
  };

  return (
    <Box component="section" aria-labelledby="result-heading">
      <Typography id="result-heading" variant="h6" component="h2" gutterBottom>
        Research result (graduate board)
      </Typography>
      <Alert severity="info" sx={{ mb: 2 }}>
        {NOT_GRADUATION_NOTICE}
      </Alert>
      <Stack spacing={2} sx={{ maxWidth: 640 }}>
        <TextField
          label="Outcome"
          value={outcome}
          onChange={(event) => setOutcome(event.target.value)}
          inputProps={{ maxLength: LIMITS.outcomeLabel }}
          disabled={mutation.locked}
          required
        />
        <ReasonListField
          reasons={reasons}
          onChange={setReasons}
          max={LIMITS.reasonsMax}
          textMax={LIMITS.reason}
          sourceMax={LIMITS.sourceRef}
          sources={(sources.data?.pages.flatMap((each) => each.items) ?? []).map((item) => ({
            value: `examination-decision:${item.id}`,
            label: item.label,
          }))}
          disabled={mutation.locked}
        />
        {sources.hasNextPage && (
          <Button onClick={() => void sources.fetchNextPage()} sx={{ alignSelf: 'flex-start' }}>
            Show more records to cite
          </Button>
        )}
        <Box>
          <Button variant="contained" onClick={() => setConfirming(true)} disabled={!canSubmit}>
            Issue result
          </Button>
        </Box>
      </Stack>

      <ExaminationFailureAlert failure={mutation.failure} onRetry={() => void mutation.retry()} retryDisabled={!online} />

      {issued && (
        <Box sx={{ mt: 2 }} aria-live="polite">
          <ExaminationStatusChip tone="complete" label={`Result issued: version ${issued.version}`} />
          <Typography variant="body2" sx={{ mt: 1 }}>
            Outcome: {issued.outcome_label}. Result id {issued.id}. This version cannot be changed.
          </Typography>
          <Box sx={{ mt: 1 }}>
            <ExaminationStatusChip
              tone={issued.award_projection === 'consumed_and_prerequisites_complete' ? 'pending' : 'blocked'}
              label="Graduation not granted by this result"
            />
          </Box>
          <Typography variant="body2" sx={{ mt: 1 }}>
            {awardProjectionText(issued.award_projection)}
          </Typography>
        </Box>
      )}

      <Dialog open={confirming} onClose={() => setConfirming(false)} aria-labelledby="result-confirm-title">
        <DialogTitle id="result-confirm-title">Issue this research result?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            The result is recorded as an immutable version with its reasons and sources. {NOT_GRADUATION_NOTICE}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button onClick={confirm} variant="contained" disabled={!canSubmit}>
            Issue result
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
