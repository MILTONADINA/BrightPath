/**
 * Versioned grade draft and submit workspace for one assessment cohort
 * (FR-004, FR-005, FR-006, FR-018). Composes the cohort read, per-learner
 * drafts, conflict handling, submission and the server-gated bulk panel.
 */
import { useCallback, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { ErrorState } from '@/components/shared/ErrorState';
import {
  GRADE_ERROR,
  type BulkDraftEntry,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-drafts';
import { BulkDraftPanel } from './BulkDraftPanel';
import type { BulkDraftAvailability } from './bulk-draft-availability';
import { GradeConflictDialog } from './GradeConflictDialog';
import { GradeLifecycleTable } from './GradeLifecycleTable';
import { GradeSubmitPanel } from './GradeSubmitPanel';
import { submitReadiness, validateScoreInput, type LifecycleLearner } from './grade-entry-model';
import { useGradeCohort } from './use-grade-cohort';
import { useGradeDraftCells } from './use-grade-draft-cells';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { useGradeSubmission } from './use-grade-submission';

export interface GradeLifecycleEntryProps {
  assessmentId: string;
  assessmentName: string;
  /** Exact server maximum as a decimal string; null blocks saving. */
  maxValue: string | null;
  learners: readonly LifecycleLearner[];
  /** Newest version per listed learner, from the draft cohort read. */
  latestVersions: readonly GradeVersionView[];
  bulkAvailability: BulkDraftAvailability;
  onReloadScale: () => void;
  onReloadCohort: () => void;
}

export function GradeLifecycleEntry(props: GradeLifecycleEntryProps) {
  const {
    assessmentId,
    assessmentName,
    maxValue,
    learners,
    latestVersions,
    bulkAvailability,
    onReloadScale,
    onReloadCohort,
  } = props;
  const cohort = useGradeCohort(assessmentId, learners, latestVersions, onReloadCohort);
  const [assignmentLost, setAssignmentLost] = useState(false);
  const loseAssignment = useCallback(() => setAssignmentLost(true), []);

  const cells = useGradeDraftCells({
    assessmentId,
    maxValue,
    current: cohort.current,
    onVersion: cohort.applyVersion,
    onAssignmentLost: loseAssignment,
  });
  const { settle } = cells;
  const applyAndSettle = useCallback(
    (views: GradeVersionView[]) => {
      cohort.applyVersions(views);
      views.forEach(settle);
    },
    [cohort, settle]
  );
  const submission = useGradeSubmission({
    assessmentId,
    learners,
    current: cohort.current,
    onVersions: cohort.applyVersions,
    onStale: cohort.reload,
    onAssignmentLost: loseAssignment,
  });

  const readiness = submitReadiness(learners, cohort.current, cells.hasUnsavedEdit);
  // A row the teacher typed into and has not saved; a saved or reloaded row is clean.
  useUnsavedInputGuard(
    learners.some(({ learnerId }) => cells.hasUnsavedEdit(learnerId)),
    JSON.stringify(learners.map(({ learnerId }) => [learnerId, cells.cellOf(learnerId).input]))
  );
  const bulkEntries = useMemo<BulkDraftEntry[]>(
    () =>
      learners.flatMap(({ learnerId }) => {
        const cell = cells.cellOf(learnerId);
        if (!cell.dirty) return [];
        const checked = validateScoreInput(cell.input, maxValue);
        return checked.ok && checked.value !== null
          ? [{ learner_id: learnerId, value: checked.value }]
          : [];
      }),
    [cells, learners, maxValue]
  );

  const conflictLabel =
    learners.find((l) => l.learnerId === cells.conflict?.learnerId)?.label ?? 'This learner';
  const keepMine = () => {
    if (cells.conflict?.code === GRADE_ERROR.SCALE_CHANGED) onReloadScale();
    cells.keepMine();
  };

  if (cohort.error) {
    return (
      <ErrorState error={cohort.error} title="Grades could not be loaded" retry={cohort.reload} />
    );
  }
  if (cohort.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress size={32} aria-label="Loading grades" />
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Paper variant="outlined" sx={{ p: 2 }} data-testid="assessment-binding">
        <Typography variant="subtitle1" component="h2">
          {assessmentName}
        </Typography>
        <Typography variant="body2">Maximum score: {maxValue ?? 'not available'}</Typography>
        <Typography variant="body2">Unit: marks</Typography>
        <Typography variant="body2">
          Policy version: bound by the server when each draft is saved
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
          Drafts are never published from this page. Online only: unsaved entries are lost if you
          close this tab.
        </Typography>
      </Paper>

      {assignmentLost && (
        <Alert
          severity="error"
          role="alert"
          data-testid="assignment-changed"
          action={
            <Button color="inherit" onClick={() => window.location.reload()}>
              Reload
            </Button>
          }
        >
          Your assignment for this class and subject changed or ended. Grade entry is blocked; your
          typed entries are kept on screen but cannot be saved.
        </Alert>
      )}

      <GradeLifecycleTable
        learners={learners}
        maxValue={maxValue}
        disabled={assignmentLost || maxValue === null}
        current={cohort.current}
        cellOf={cells.cellOf}
        onEdit={cells.edit}
        onSave={(id) => void cells.save(id)}
      />

      <GradeSubmitPanel
        readiness={readiness}
        outcome={submission.outcome}
        disabled={assignmentLost}
        onSubmit={() => void submission.submit()}
      />

      {bulkAvailability.enabled && !assignmentLost && (
        <BulkDraftPanel
          assessmentId={assessmentId}
          maxValue={maxValue}
          learners={learners}
          entries={bulkEntries}
          onApplied={applyAndSettle}
        />
      )}

      <GradeConflictDialog
        conflict={cells.conflict}
        learnerLabel={conflictLabel}
        onKeepMine={keepMine}
        onTakeServer={cells.takeServer}
      />
    </Box>
  );
}
