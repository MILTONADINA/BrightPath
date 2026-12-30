/**
 * Submit a complete cohort of drafts for the configured next review state
 * (FR-006, US-01.6). The request carries only learner ids and the exact base
 * versions the teacher saw; no score, total or publication state is sent.
 * A retry of the same cohort payload reuses the same intent, so a replay or
 * lost response collapses to one submission on the server.
 */
import { useCallback, useRef, useState } from 'react';
import {
  GRADE_ERROR,
  newGradeIntentId,
  readGradeFailure,
  submitGrades,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-drafts';
import type { LifecycleLearner } from './grade-entry-model';

export type SubmitOutcome =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'submitted'; count: number }
  | { kind: 'unknown'; message: string }
  | { kind: 'refused'; code: string | null; message: string };

export interface UseGradeSubmissionArgs {
  assessmentId: string;
  learners: readonly LifecycleLearner[];
  current: (learnerId: string) => GradeVersionView | null;
  onVersions: (views: GradeVersionView[]) => void;
  onStale: () => void;
  onAssignmentLost: () => void;
}

function labelFor(learners: readonly LifecycleLearner[], id: unknown): string | null {
  if (typeof id !== 'string') return null;
  return learners.find((l) => l.learnerId === id)?.label ?? null;
}

export function useGradeSubmission(args: UseGradeSubmissionArgs) {
  const { assessmentId, learners, current, onVersions, onStale, onAssignmentLost } = args;
  const [outcome, setOutcome] = useState<SubmitOutcome>({ kind: 'idle' });
  const pending = useRef<{ intentId: string; payloadKey: string } | null>(null);

  const submit = useCallback(async () => {
    const baseVersions: { learner_id: string; version: number }[] = [];
    for (const { learnerId } of learners) {
      const view = current(learnerId);
      if (!view) {
        setOutcome({
          kind: 'refused',
          code: GRADE_ERROR.SUBMISSION_INCOMPLETE,
          message: 'Every learner needs a saved draft before you submit',
        });
        return;
      }
      baseVersions.push({ learner_id: learnerId, version: view.version });
    }
    const payloadKey = JSON.stringify([assessmentId, baseVersions]);
    const intentId =
      pending.current?.payloadKey === payloadKey ? pending.current.intentId : newGradeIntentId();
    pending.current = { intentId, payloadKey };
    setOutcome({ kind: 'submitting' });
    try {
      const result = await submitGrades({ intentId, assessmentId, baseVersions });
      pending.current = null;
      const versions = Array.isArray(result?.versions) ? result.versions : [];
      onVersions(versions);
      setOutcome({ kind: 'submitted', count: new Set(versions.map((v) => v.learner_id)).size });
    } catch (error) {
      const failure = readGradeFailure(error);
      if (failure.kind === 'unknown' || failure.status >= 500) {
        setOutcome({
          kind: 'unknown',
          message:
            'Submission outcome unknown: the server may have received it. Nothing is shown as submitted; Retry submission sends the same request and cannot submit twice.',
        });
        return;
      }
      pending.current = null;
      const code = failure.code;
      const details = failure.details ?? {};
      if (code === GRADE_ERROR.ASSIGNMENT_REQUIRED) {
        onAssignmentLost();
        setOutcome({ kind: 'refused', code, message: 'Your assignment for this class and subject changed' });
        return;
      }
      if (code === GRADE_ERROR.STALE_BASE) {
        onStale();
        const who = labelFor(learners, details.learner_id);
        setOutcome({
          kind: 'refused',
          code,
          message: `${who ? `${who}'s grade` : 'A grade'} changed after you loaded the cohort. Both versions are kept; the current versions are reloaded. Review and submit again.`,
        });
        return;
      }
      if (code === GRADE_ERROR.SUBMISSION_INCOMPLETE) {
        const who = labelFor(learners, details.learner_id);
        const missing = typeof details.missing_count === 'number' ? details.missing_count : null;
        const extra = typeof details.unexpected_count === 'number' ? details.unexpected_count : null;
        const parts = [
          who ? `${who} has no entered grade` : null,
          missing ? `${missing} roster learner(s) are missing` : null,
          extra ? `${extra} learner(s) are no longer on the roster` : null,
        ].filter(Boolean);
        onStale();
        setOutcome({
          kind: 'refused',
          code,
          message: `The submission is incomplete${parts.length ? `: ${parts.join('; ')}` : ''}. Nothing was submitted.`,
        });
        return;
      }
      if (code === GRADE_ERROR.INVALID_TRANSITION) {
        onStale();
        setOutcome({ kind: 'refused', code, message: 'Only current drafts can be submitted. Nothing was submitted.' });
        return;
      }
      setOutcome({ kind: 'refused', code, message: 'The cohort was not submitted.' });
    }
  }, [assessmentId, current, learners, onAssignmentLost, onStale, onVersions]);

  return { outcome, submit };
}
