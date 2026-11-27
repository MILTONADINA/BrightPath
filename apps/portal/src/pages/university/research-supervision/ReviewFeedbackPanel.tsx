/**
 * Released feedback and appeal state for one panel decision (FR-005 / US-77.3).
 * Reasons are read per audience the decision named; an audience it did not name
 * is denied by the backend and shown as a denial, not as empty feedback.
 * Internal notes are never part of any read.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  fetchReviewFeedback,
  type ResearchReviewFeedbackView,
  type ResearchReviewView,
  type ResearchStaffFeedbackAudience,
} from '@/lib/api/university/research-supervision';
import { parseResearchError, type ResearchApiError } from './research-error.helper';
import { ResearchErrorAlert } from './ResearchStates';

export const DECISION_LABEL: Record<string, string> = {
  approve: 'Approved',
  require_revision: 'Revision required',
  reject: 'Rejected',
  refer_for_ethics: 'Referred for ethics review',
};

export const AUDIENCE_LABEL: Record<ResearchStaffFeedbackAudience, string> = {
  supervisor_assigned: 'Assigned supervisor',
  registrar_scope: 'Registrar',
};

export function appealSentence(appealState: string): string {
  if (appealState === 'open') return 'Appeal open: this outcome can be appealed. A correction or appeal adds a new record and keeps this original outcome.';
  if (appealState === 'not_applicable') return 'No appeal applies to an approval.';
  return `Appeal state: ${appealState}.`;
}

export function ReviewFeedbackPanel({ projectId, review }: { projectId: string; review: ResearchReviewView }) {
  const audiences = review.feedback_audiences;
  const [audience, setAudience] = useState<ResearchStaffFeedbackAudience | ''>(audiences[0] ?? '');
  const [feedback, setFeedback] = useState<ResearchReviewFeedbackView | null>(null);
  const [error, setError] = useState<ResearchApiError | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async () => {
    if (!audience) return;
    setLoading(true);
    setError(null);
    try {
      setFeedback(await fetchReviewFeedback(projectId, review.id, audience));
    } catch (caught) {
      setFeedback(null);
      setError(parseResearchError(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ mt: 2 }} aria-label="Panel decision record">
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1, flexWrap: 'wrap' }}>
        <Chip label={`Decision: ${DECISION_LABEL[review.decision] ?? review.decision}`} />
        <Chip variant="outlined" label={`Examined version ${review.examined_version}`} />
      </Stack>
      <Typography variant="body2" sx={{ mb: 1 }}>
        {appealSentence(feedback?.appeal_state ?? review.appeal_state)}
      </Typography>
      <Alert severity="info" role="status" sx={{ mb: 1 }}>
        This decision does not give permission to collect data. Ethics approval is a separate decision.
      </Alert>
      {audiences.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          The reasons were not released to any audience.
        </Typography>
      ) : (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
          <TextField
            select
            size="small"
            label="Released to"
            value={audience}
            onChange={(event) => setAudience(event.target.value as ResearchStaffFeedbackAudience)}
            sx={{ minWidth: 200 }}
          >
            {audiences.map((item) => (
              <MenuItem key={item} value={item}>
                {AUDIENCE_LABEL[item] ?? item}
              </MenuItem>
            ))}
          </TextField>
          <Button variant="outlined" onClick={() => void load()} disabled={!audience || loading}>
            {loading ? 'Loading…' : 'Show released reasons'}
          </Button>
        </Stack>
      )}
      {error ? <ResearchErrorAlert error={error} title="Could not load feedback" /> : null}
      {feedback ? (
        <Box component="ul" sx={{ mt: 1, pl: 3 }} aria-label={`Reasons released to ${AUDIENCE_LABEL[feedback.audience]}`}>
          {feedback.reasons.length === 0 ? <li>No reasons were recorded.</li> : feedback.reasons.map((reason, index) => <li key={index}>{reason}</li>)}
        </Box>
      ) : null}
    </Box>
  );
}
