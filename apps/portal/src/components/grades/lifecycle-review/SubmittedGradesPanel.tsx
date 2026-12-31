/**
 * FR-021 (BP-GRADE-APPROVE-001, J051): the approver's way to submitted grade
 * versions. Choose an assessment; its grade review (FR-007, FR-008) opens here.
 * A failed read is shown as a failure, never as an empty choice.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { ReadFailure, Unanswered } from '@/components/assessments/GradesTable';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import { GradeLifecycleReviewPanel } from './GradeLifecycleReviewPanel';
import { GRADE_MODERATION_OFFERED } from '@/pages/grades/grade-screen-offers';
import { useSubmittedGradeChoices } from './submitted-grade-choices';

export function SubmittedGradesPanel() {
  const { organizationId, periodId, setPeriodId, periods, assignments, definitions, records, choices } =
    useSubmittedGradeChoices();
  const [assessmentId, setAssessmentId] = useState('');
  const leave = useGuardedLeave();
  const chosen = choices.some((choice) => choice.id === assessmentId) ? assessmentId : '';
  const failed = [assignments, definitions, records].filter((query) => query.isError);
  const waiting = [assignments, definitions, records].filter((query) => query.isLoading || query.isPaused);
  const answered = failed.length === 0 && waiting.length === 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {failed.length > 0 && (
        <ReadFailure error={failed[0].error} retry={() => failed.forEach((query) => void query.refetch())} />
      )}
      {waiting.length > 0 && (
        <Unanswered
          paused={waiting.some((query) => query.isPaused)}
          label="Loading assessments..."
          retry={() => waiting.forEach((query) => void query.refetch())}
        />
      )}
      {!organizationId && (
        <Alert severity="warning" role="status">No school is selected, so defined assessments cannot be listed.</Alert>
      )}
      <TextField
        select
        label="Academic period"
        value={periodId}
        onChange={(e) => { const value = e.target.value; void leave(async () => setPeriodId(value)); }}
        sx={{ maxWidth: 480 }}
      >
        {periods.map((period) => (
          <MenuItem key={period.id} value={period.id} sx={{ minHeight: 48 }}>{period.name}</MenuItem>
        ))}
      </TextField>
      <TextField
        select
        label="Assessment"
        value={chosen}
        onChange={(e) => { const value = e.target.value; void leave(async () => setAssessmentId(value)); }}
        helperText={periodId ? undefined : 'Choose a period to list its defined assessments.'}
        sx={{ maxWidth: 480 }}
      >
        {choices.map((choice) => (
          <MenuItem key={choice.id} value={choice.id} sx={{ minHeight: 48 }}>{choice.label}</MenuItem>
        ))}
      </TextField>
      {chosen ? (
        <GradeLifecycleReviewPanel key={chosen} assessmentId={chosen} moderationOffered={GRADE_MODERATION_OFFERED} />
      ) : (
        answered && (
          <Alert severity="info" role="status">
            {periodId && choices.length === 0
              ? 'No assessments to review in this period.'
              : 'Choose an assessment to see its submitted grades.'}
          </Alert>
        )
      )}
    </Box>
  );
}
