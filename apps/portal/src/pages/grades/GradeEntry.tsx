/**
 * Grade Entry (/grades/class-entry)
 *
 * Versioned grade draft and submit lifecycle of feature 01 (FR-004, FR-005,
 * FR-006, FR-018). Every write goes through the NestJS academic-publication
 * routes; the legacy in-place grade writes and the ungated bulk entry sheet
 * are not reachable from this page. No average, total or pass rate is
 * computed here: unentered grades are shown as "Not entered", never as zero.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { fetchAssessmentById } from '@/lib/api/grades/assessments';
import { teacherPortalService } from '@/lib/api/teacher-portal';
import { GRADE_COHORT_MAX } from '@/lib/api/academic-publication/grade-drafts';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';
import { resolveBulkDraftAvailability } from '@/components/grades/lifecycle-entry/bulk-draft-availability';
import { toExactMaximum, type LifecycleLearner } from '@/components/grades/lifecycle-entry/grade-entry-model';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function GradeEntry() {
  const [assessmentInput, setAssessmentInput] = useState('');
  const [assessmentId, setAssessmentId] = useState('');
  const inputValid = UUID_PATTERN.test(assessmentInput.trim());

  const assessment = useQuery({
    queryKey: ['academic-publication', 'grade-entry-assessment', assessmentId],
    queryFn: () => fetchAssessmentById(assessmentId),
    enabled: assessmentId !== '',
  });
  const classRef = assessment.data?.class_section_id ?? assessment.data?.class_id ?? '';
  const roster = useQuery({
    queryKey: ['academic-publication', 'grade-entry-roster', classRef],
    queryFn: () => teacherPortalService.getClassRoster(classRef, ''),
    enabled: classRef !== '',
  });

  const learners = useMemo<LifecycleLearner[]>(
    () =>
      (roster.data ?? []).map((student) => ({
        learnerId: student.id,
        label: student.profiles?.full_name?.trim() || student.admission_number || 'Unnamed learner',
      })),
    [roster.data],
  );
  const maxValue = toExactMaximum(assessment.data?.max_marks);
  const bulkAvailability = resolveBulkDraftAvailability(null);

  const body = () => {
    if (!assessmentId) {
      return (
        <Paper variant="outlined" sx={{ py: 6, textAlign: 'center' }}>
          <Typography component="h2" variant="h6">Choose an assessment</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Enter the assessment to draft and submit grades for its current roster.
          </Typography>
        </Paper>
      );
    }
    const readError = assessment.error ?? roster.error;
    if (readError) {
      return (
        <ErrorState
          error={readError as Error}
          title="The assessment or roster could not be loaded"
          retry={() => { void assessment.refetch(); void roster.refetch(); }}
        />
      );
    }
    if (assessment.isLoading || (classRef !== '' && roster.isLoading)) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={32} aria-label="Loading assessment" />
        </Box>
      );
    }
    if (!classRef) {
      return <Typography role="alert">This assessment is not linked to a class, so grades cannot be entered.</Typography>;
    }
    if (learners.length === 0) {
      return <Typography>No learners are on this assessment's roster.</Typography>;
    }
    if (learners.length > GRADE_COHORT_MAX) {
      return <Typography role="alert">This roster is larger than the supported cohort size ({GRADE_COHORT_MAX}).</Typography>;
    }
    return (
      <GradeLifecycleEntry
        key={assessmentId}
        assessmentId={assessmentId}
        assessmentName={assessment.data?.name ?? 'Assessment'}
        maxValue={maxValue}
        learners={learners}
        bulkAvailability={bulkAvailability}
        onReloadScale={() => { void assessment.refetch(); }}
      />
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grade Entry" description="Draft grades and submit them for review" />
      <Box
        component="form"
        sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}
        onSubmit={(event) => {
          event.preventDefault();
          if (inputValid) setAssessmentId(assessmentInput.trim());
        }}
      >
        <TextField
          id="grade-entry-assessment"
          label="Assessment ID"
          size="small"
          value={assessmentInput}
          onChange={(event) => setAssessmentInput(event.target.value)}
          error={assessmentInput !== '' && !inputValid}
          helperText={assessmentInput !== '' && !inputValid ? 'Enter a valid assessment ID' : ' '}
          sx={{ minWidth: 320 }}
        />
        <Button type="submit" variant="contained" sx={{ minHeight: 48 }} disabled={!inputValid}>
          Open assessment
        </Button>
      </Box>
      {body()}
    </Box>
  );
}
