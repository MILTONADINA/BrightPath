/**
 * Shared backend reads for the assessment definition screens (US-02.2): the school's policy
 * versions and the caller's live assignments. Same query keys everywhere, so one fetch serves
 * the form and the list.
 */
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import type { AssessmentPolicyVersion, KeysetPage } from './assessment-screen-shared';
import type { AssessmentAssignment } from './assessment-definition-draft';

export function useAssessmentPolicies(organizationId: string | null | undefined) {
  return useQuery({
    queryKey: ['assessment-policies', organizationId],
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssessmentPolicyVersion>>(
        '/academic/assessment-policies',
        { params: { organization_id: organizationId, limit: 25 } }
      );
      return response.data;
    },
  });
}

/** The caller's own live assignments (a definer who teaches the subject/cohort). */
export const OWN_ASSIGNMENTS_PATH = '/academic/assessment-assignments';
/**
 * Every live assignment of the school (BP-ASSESSMENT-DEFINE-001, school administrator). The own
 * route is role-gated to teaching labels and the administrator usually teaches nothing, so the
 * holder of the catalogue grant reads the school-wide picker route instead (openapi.json
 * AcademicAssessmentAssignmentsController_school).
 */
export const SCHOOL_ASSIGNMENTS_PATH = '/academic/assessment-assignments/school';
export const DEFINE_OPERATION_ID = 'BP-ASSESSMENT-DEFINE-001';

/**
 * Picker source: the school-wide read when the live projection admits BP-ASSESSMENT-DEFINE-001,
 * otherwise the caller's own assignments. Waits while the projection loads; an unavailable
 * projection fails closed to the own read (the backend still authorizes either call).
 */
export function useAssessmentAssignments(organizationId: string | null | undefined) {
  const projection = useCapabilityProjection();
  const schoolWide = projection.status === 'ready' && projection.admitted.has(DEFINE_OPERATION_ID);
  const path = schoolWide ? SCHOOL_ASSIGNMENTS_PATH : OWN_ASSIGNMENTS_PATH;
  return useQuery({
    queryKey: ['assessment-assignments', organizationId, path],
    enabled: Boolean(organizationId) && projection.status !== 'loading',
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssessmentAssignment>>(path, {
        params: { organization_id: organizationId, limit: 100 },
      });
      return response.data;
    },
  });
}
