/**
 * FR-021: what the approver can choose to review. Defined assessments are read
 * per academic period (GET /academic/assessments, all pages); the periods come
 * from the school's live assignments. Older assessment records need no period.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/backend-api';
import { fetchAssessments } from '@/lib/api/grades';
import { useAssessmentAssignments } from '@/pages/academic/assessment-definition-queries';
import { assignmentPairs, pairKey, type AssessmentDefinitionVersion } from '@/pages/academic/assessment-definition-draft';
import type { KeysetPage } from '@/pages/academic/assessment-screen-shared';
import { assertRowCeiling } from '@/lib/api/bounded-rows';

async function fetchDefinitions(organizationId: string, periodId: string) {
  const rows: AssessmentDefinitionVersion[] = [];
  let cursor: string | null = null;
  do {
    const { data }: { data: KeysetPage<AssessmentDefinitionVersion> } = await backendApi.get('/academic/assessments', {
      params: { organization_id: organizationId, period_id: periodId, limit: 100, ...(cursor ? { cursor } : {}) },
    });
    assertRowCeiling('Assessments', rows.length, data.items.length);
    rows.push(...data.items);
    cursor = data.has_more ? data.next_cursor : null;
  } while (cursor);
  return rows;
}

export function useSubmittedGradeChoices() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const [periodId, setPeriodId] = useState('');
  const assignments = useAssessmentAssignments(organizationId);
  const pairs = assignmentPairs(assignments.data?.items ?? []);
  const periods = pairs
    .flatMap((pair) => pair.periods)
    .filter((period, index, all) => all.findIndex((p) => p.id === period.id) === index);
  const definitions = useQuery({
    queryKey: ['assessment-definitions', 'review', organizationId, periodId],
    enabled: Boolean(organizationId) && periodId !== '',
    queryFn: () => fetchDefinitions(organizationId as string, periodId),
  });
  const records = useQuery({ queryKey: ['assessments', 'review-choice', organizationId], queryFn: () => fetchAssessments(undefined, 'approve') });

  const choices = [
    ...(definitions.data ?? []).map((row) => {
      const pair = pairs.find((p) => p.key === pairKey(row.subject_id, row.cohort_id));
      return { id: row.definition_id, label: pair ? `${pair.label}: ${row.component_key}` : row.component_key };
    }),
    ...(records.data ?? []).map((row) => ({ id: row.id, label: row.name })),
  ];
  return { organizationId, periodId, setPeriodId, periods, assignments, definitions, records, choices };
}
