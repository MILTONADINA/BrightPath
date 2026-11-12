/**
 * Current authorized version per roster learner, read from the backend
 * (GET /academic-publication/grades/history/:learnerId, limit 1). A failed
 * read is surfaced as an error, never as "not entered" (INV-TRUTH-001).
 * Versions returned by saves/submissions are merged by version number, so
 * the newest known version always wins.
 */
import { useCallback, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  fetchCohortLatestVersions,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-drafts';
import { newerVersion, type LifecycleLearner } from './grade-entry-model';

export function gradeCohortKey(assessmentId: string, learnerIds: readonly string[]) {
  return ['academic-publication', 'grade-cohort', assessmentId, learnerIds.join(',')] as const;
}

export function useGradeCohort(assessmentId: string, learners: readonly LifecycleLearner[]) {
  const learnerIds = useMemo(() => learners.map((l) => l.learnerId), [learners]);
  const query = useQuery({
    queryKey: gradeCohortKey(assessmentId, learnerIds),
    queryFn: () => fetchCohortLatestVersions(assessmentId, learnerIds),
    enabled: assessmentId !== '' && learnerIds.length > 0,
    staleTime: 0,
  });
  const [overrides, setOverrides] = useState<Record<string, GradeVersionView>>({});

  const current = useCallback(
    (learnerId: string): GradeVersionView | null =>
      newerVersion(query.data?.get(learnerId) ?? null, overrides[learnerId]),
    [overrides, query.data],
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

  const reload = useCallback(() => {
    void query.refetch();
  }, [query]);

  return {
    current,
    applyVersion,
    applyVersions,
    reload,
    isLoading: query.isLoading,
    error: query.error as Error | null,
  };
}
