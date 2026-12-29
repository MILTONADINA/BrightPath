/**
 * Grade Entry (/grades/class-entry)
 *
 * Versioned grade draft and submit lifecycle of feature 01 (FR-004, FR-005,
 * FR-006, FR-018). Every write goes through the NestJS academic-publication
 * routes; the legacy in-place grade writes and the ungated bulk entry sheet
 * are not reachable from this page. No average, total or pass rate is
 * computed here: unentered grades are shown as "Not entered", never as zero.
 *
 * The roster, the exact maximum and the current versions all come from the
 * single supporting cohort read (BP-GRADE-DRAFT-001, INV-AUTHZ-046). It is the
 * only read a grant-only teacher can make, so this page never calls the
 * class-roster or per-learner history routes. A roster larger than the read
 * cap is refused, never silently shortened: a submission needs the complete
 * cohort.
 *
 * FR-022: an assessment is chosen from the teacher's own list, never by a typed
 * identifier. The list also supplies the display name: the single assessment
 * read is admitted by role label only, so this page does not call it.
 */
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { PageHeader } from '@/components/shared/PageHeader';
import { ErrorState } from '@/components/shared/ErrorState';
import { fetchGradeDraftCohort } from '@/lib/api/academic-publication/grade-drafts';
import { GradeLifecycleEntry } from '@/components/grades/lifecycle-entry/GradeLifecycleEntry';
import { resolveBulkDraftAvailability } from '@/components/grades/lifecycle-entry/bulk-draft-availability';
import { useGuardedLeave } from '@/hooks/useUnsavedInputGuard';
import { DraftAssessmentList } from '@/components/grades/lifecycle-entry/DraftAssessmentList';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import type { DraftAssessment } from '@/lib/api/academic-publication/grade-drafts';
import {
  toExactMaximum,
  type LifecycleLearner,
} from '@/components/grades/lifecycle-entry/grade-entry-model';

export default function GradeEntry() {
  const [assessmentId, setAssessmentId] = useState('');
  const guardedLeave = useGuardedLeave();
  // FR-022: the teacher's own list, offered on the admitted operation alone.
  // Its name also labels the entry.
  const projection = useCapabilityProjection();
  const mayDraft = projection.status === 'ready' && projection.admitted.has('BP-GRADE-DRAFT-001');
  // A role label can open this route when the release does not offer the list:
  // the screen says so. A loading or failed projection is not that answer.
  const notOffered =
    projection.status === 'ready'
      ? !mayDraft
      : projection.status === 'unavailable' && projection.failure === 'release_unavailable';
  const [listed, setListed] = useState<DraftAssessment | null>(null);
  const openListed = (chosen: DraftAssessment) => {
    // Opening the current assessment leaves a dirty editor mounted, unasked.
    if (chosen.id === assessmentId) return;
    void guardedLeave(async () => {
      setListed(chosen);
      setAssessmentId(chosen.id);
    });
  };

  const cohort = useQuery({
    queryKey: ['academic-publication', 'grade-draft-cohort', assessmentId],
    queryFn: () => fetchGradeDraftCohort(assessmentId),
    enabled: assessmentId !== '',
  });
  const reloadCohort = () => {
    void cohort.refetch();
  };

  const learners = useMemo<LifecycleLearner[]>(
    () =>
      (cohort.data?.learners ?? []).map((learner) => ({
        learnerId: learner.learner_id,
        label: learner.label,
      })),
    [cohort.data]
  );
  const maxValue = toExactMaximum(cohort.data?.max_value);
  const bulkAvailability = resolveBulkDraftAvailability(null);

  const body = () => {
    if (!assessmentId) {
      return (
        <Paper variant="outlined" sx={{ py: 6, textAlign: 'center' }}>
          <Typography component="h2" variant="h6">
            Choose an assessment
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Open one of your assessments to draft and submit grades for its current roster.
          </Typography>
        </Paper>
      );
    }
    if (cohort.error) {
      return (
        <ErrorState
          error={cohort.error}
          title="The assessment roster could not be loaded"
          retry={reloadCohort}
        />
      );
    }
    if (cohort.isLoading) {
      return (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
          <CircularProgress size={32} aria-label="Loading assessment" />
        </Box>
      );
    }
    if (cohort.data?.truncated) {
      return (
        <Typography role="alert">
          This roster has more than 100 learners, so it cannot be entered here.
        </Typography>
      );
    }
    if (learners.length === 0) {
      return <Typography>No learners are on this assessment's roster.</Typography>;
    }
    return (
      <GradeLifecycleEntry
        key={assessmentId}
        assessmentId={assessmentId}
        assessmentName={listed?.name ?? 'Assessment'}
        maxValue={maxValue}
        learners={learners}
        latestVersions={cohort.data?.latest_versions ?? []}
        bulkAvailability={bulkAvailability}
        onReloadScale={reloadCohort}
        onReloadCohort={reloadCohort}
      />
    );
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader title="Grade Entry" description="Draft grades and submit them for review" />
      {mayDraft && <DraftAssessmentList onOpen={openListed} />}
      {notOffered && (
        <Alert severity="info" role="alert">
          This is not available in your school&apos;s release.
        </Alert>
      )}
      {/* An open entry stays mounted: a refreshed projection never drops typed input. */}
      {(!notOffered || assessmentId) && body()}
    </Box>
  );
}
