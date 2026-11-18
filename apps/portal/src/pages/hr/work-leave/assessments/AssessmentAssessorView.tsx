/**
 * Assessor view (FR-013): publish criteria, see them before recording,
 * record under them and see the conflict-check result, then review an
 * assessment's current version when a concurrent correction conflicts.
 *
 * Recording is offered only against criteria shown on this screen. There is
 * no criteria read operation, so an assessment cannot be recorded against a
 * criteria version whose wording the assessor has not seen here (deny by
 * default; open question recorded with the feature notes).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { WorkLeaveCriteriaVersion } from '@/lib/api/work-leave/assessments';
import AssessmentCriteriaForm from './AssessmentCriteriaForm';
import AssessmentRecordForm from './AssessmentRecordForm';
import AssessmentLookup from './AssessmentLookup';
import type { WorkLeaveError } from './workLeaveErrors';

interface AssessmentAssessorViewProps {
  online: boolean;
  onDenied: (error: WorkLeaveError) => void;
}

export default function AssessmentAssessorView({ online, onDenied }: AssessmentAssessorViewProps) {
  const [criteria, setCriteria] = useState<WorkLeaveCriteriaVersion | null>(null);
  const [reviewId, setReviewId] = useState<string | undefined>(undefined);

  return (
    <Box>
      {criteria ? (
        <Alert
          severity="success"
          role="status"
          sx={{ mb: 2 }}
          action={(
            <Button color="inherit" size="small" onClick={() => setCriteria(null)} sx={{ minHeight: 48 }}>
              Publish other criteria
            </Button>
          )}
        >
          Criteria version {criteria.version} for {criteria.purpose} is published.
        </Alert>
      ) : (
        <AssessmentCriteriaForm online={online} onPublished={setCriteria} onDenied={onDenied} />
      )}
      {criteria ? (
        <AssessmentRecordForm criteria={criteria} online={online} onDenied={onDenied} onReview={setReviewId} />
      ) : (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }} data-testid="record-needs-criteria">
          Publish the criteria first. An assessment is recorded only against criteria shown here.
        </Typography>
      )}
      <Paper variant="outlined" sx={{ p: 2 }} aria-labelledby="assessor-review-title">
        <Typography id="assessor-review-title" component="h2" variant="h6" gutterBottom>
          3. Review an assessment
        </Typography>
        <AssessmentLookup mode="assessor" online={online} initialId={reviewId} onDenied={onDenied} />
      </Paper>
    </Box>
  );
}
