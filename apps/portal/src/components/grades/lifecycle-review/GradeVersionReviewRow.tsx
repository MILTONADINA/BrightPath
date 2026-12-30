/**
 * One learner's current grade version with its configured review action
 * (FR-007, FR-008): the moderation form, the approval form, or no action.
 * Recorded decisions are shown with reviewer provenance.
 */
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import type {
  GradeReviewPolicy,
  GradeReviewQueueItem,
} from '@/lib/api/academic-publication/grade-reviews';
import { AssessmentWorkflowComments } from '@/pages/grades/AssessmentWorkflowComments';
import { ApprovalDecisionForm } from './ApprovalDecisionForm';
import { ModerationForm } from './ModerationForm';
import { ReviewStatusChips } from './ReviewStatusChips';
import { eligibleStage } from './review-eligibility';

interface GradeVersionReviewRowProps {
  item: GradeReviewQueueItem;
  policy: GradeReviewPolicy | null;
  onRecorded: () => void;
  moderationOffered: boolean;
}

function displayValue(item: GradeReviewQueueItem): string {
  const v = item.version;
  return v.value_status === 'NOT_ENTERED' || v.value === null
    ? 'Not entered'
    : `${v.value} / ${v.max_value}`;
}

export function GradeVersionReviewRow({ item, policy, onRecorded, moderationOffered }: GradeVersionReviewRowProps) {
  const v = item.version;
  const stage = eligibleStage(policy, v.state);
  return (
    <Paper
      variant="outlined"
      component="li"
      data-testid={`review-row-${v.id}`}
      sx={{ p: 2, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 1.5 }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
        <Box>
          <Box component="p" sx={{ m: 0, fontWeight: 600, overflowWrap: 'anywhere' }}>
            {item.learner_name ?? `Learner ${v.learner_id}`}
          </Box>
          <Box component="p" sx={{ m: 0, fontSize: '0.875rem', color: 'text.secondary' }}>
            Score: {displayValue(item)} · Version {v.version} · Last action by {v.acted_by}
          </Box>
        </Box>
        <ReviewStatusChips state={v.state} />
      </Box>
      <AssessmentWorkflowComments reviews={item.reviews} />
      {stage === 'MODERATION' && moderationOffered && (
        <ModerationForm item={item} onRecorded={onRecorded} />
      )}
      {stage === 'MODERATION' && !moderationOffered && (
        <Alert severity="info" role="status">
          Moderation is not available in your school&apos;s release.
        </Alert>
      )}
      {stage === 'APPROVAL' && <ApprovalDecisionForm item={item} onRecorded={onRecorded} />}
    </Paper>
  );
}
