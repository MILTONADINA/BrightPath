/**
 * Shared backend reads for the assessment definition screens (US-02.2): the school's policy
 * versions and the caller's live assignments. Same query keys everywhere, so one fetch serves
 * the form and the list.
 */
import { useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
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

export function useAssessmentAssignments(organizationId: string | null | undefined) {
  return useQuery({
    queryKey: ['assessment-assignments', organizationId],
    enabled: Boolean(organizationId),
    queryFn: async () => {
      const response = await backendApi.get<KeysetPage<AssessmentAssignment>>(
        '/academic/assessment-assignments',
        { params: { organization_id: organizationId, limit: 100 } }
      );
      return response.data;
    },
  });
}
