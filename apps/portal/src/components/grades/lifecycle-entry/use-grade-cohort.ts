/**
 * Current authorized version per roster learner, taken from the draft cohort
 * read (GET /academic-publication/grades/drafts/:assessmentId/cohort,
 * BP-GRADE-DRAFT-001 / INV-AUTHZ-046). This hook performs no read of its own:
 * the cohort read is the only roster/maximum/version source, so a grant-only
 * teacher never calls the class-roster or per-learner history routes. A
 * failed cohort read is surfaced by the caller as an error, never as "not
 * entered" (INV-TRUTH-001). Versions returned by saves/submissions are merged
 * by version number, so the newest known version always wins.
 */
import { useCallback, useMemo, useState } from 'react';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-drafts';
import { newerVersion, type LifecycleLearner } from './grade-entry-model';

export function useGradeCohort(
  assessmentId: string,
  learners: readonly LifecycleLearner[],
  latestVersions: readonly GradeVersionView[],
  reloadCohort: () => void,
) {
  const base = useMemo(() => {
    const roster = new Set(learners.map((l) => l.learnerId));
    const map = new Map<string, GradeVersionView>();
    for (const view of latestVersions) {
      if (view.assessment_id !== assessmentId || !roster.has(view.learner_id)) continue;
      map.set(view.learner_id, newerVersion(map.get(view.learner_id), view) ?? view);
    }
    return map;
  }, [assessmentId, learners, latestVersions]);

  const [overrides, setOverrides] = useState<Record<string, GradeVersionView>>({});

  const current = useCallback(
    (learnerId: string): GradeVersionView | null =>
      newerVersion(base.get(learnerId) ?? null, overrides[learnerId]),
    [base, overrides],
  );

  const applyVersion = useCallback((view: GradeVersionView) => {
    setOverrides((prev) => ({
      ...prev,
      [view.learner_id]: newerVersion(prev[view.learner_id], view) ?? view,
    }));
  }, []);

  const applyVersions = useCallback((views: readonly GradeVersionView[]) => {
    setOverrides((prev) => {
      const next = { ...prev };
      for (const view of views) {
        next[view.learner_id] = newerVersion(next[view.learner_id], view) ?? view;
      }
      return next;
    });
  }, []);

  const reload = useCallback(() => reloadCohort(), [reloadCohort]);

  return {
    current,
    applyVersion,
    applyVersions,
    reload,
    isLoading: false,
    error: null,
  };
}
