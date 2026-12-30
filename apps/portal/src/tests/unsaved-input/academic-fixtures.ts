import type { AssessmentAssignment } from '@/pages/academic/assessment-definition-draft';
import type { AssessmentPolicyVersion } from '@/pages/academic/assessment-screen-shared';

export const assignments: AssessmentAssignment[] = [{
  assignment_id: 'assignment-1', subject_id: 'subject-1', subject_name: 'Math',
  cohort_id: 'cohort-1', cohort_name: 'Class one', periods: [{ id: 'period-1', name: 'Term one' }],
}];
export const policies: AssessmentPolicyVersion[] = [{
  id: 'policy-1', organization_id: 'school-1', version: 1,
  effective_from: '2026-01-01', effective_to: null, rounding_policy: 'HALF_UP_2DP',
  required_total: '100', weights: [], status_semantics: {}, descriptor_profile_key: null,
}];
