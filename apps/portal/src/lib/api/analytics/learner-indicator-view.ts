/**
 * Feature 63 FR-023 (J062): one learner's published indicator values. There is
 * no score. Each admission has its own address.
 */
import { backendApi } from '../backendApi';

export type LearnerViewBasis = 'taught-learners' | 'welfare-learners';

export interface ViewLearner {
  id: string;
  full_name: string;
  admission_number: string;
}
export interface LearnerIndicator {
  value_id: string;
  code: string;
  version: number;
  sources: string[];
  value: string | null;
  missing: string[];
  stale: string[];
  window_start: string;
  window_end: string;
  computed_at: string;
}

const base = (schoolId: string, basis: LearnerViewBasis) =>
  `/analytics/schools/${encodeURIComponent(schoolId)}/${basis}`;

export async function fetchViewLearners(schoolId: string, basis: LearnerViewBasis, cursor: string | null) {
  const { data } = await backendApi.get<{ data: ViewLearner[]; next_cursor: string | null }>(
    base(schoolId, basis),
    { params: cursor ? { cursor } : {} },
  );
  return data;
}

export async function fetchLearnerIndicators(schoolId: string, basis: LearnerViewBasis, studentId: string) {
  const { data } = await backendApi.get<{ data: LearnerIndicator[] }>(
    `${base(schoolId, basis)}/${encodeURIComponent(studentId)}/indicators`,
  );
  return data.data;
}
