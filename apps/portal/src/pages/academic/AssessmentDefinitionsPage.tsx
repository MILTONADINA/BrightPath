/**
 * /academic/assessment-definitions (US-02.2): define an assessment, then change it or read its
 * version history. Both parts read the same cached policy and assignment queries.
 */
import Stack from '@mui/material/Stack';
import { useAuth } from '@/contexts/AuthContext';
import AssessmentDefinitionForm from './AssessmentDefinitionForm';
import AssessmentDefinitionList from './AssessmentDefinitionList';
import { useAssessmentAssignments, useAssessmentPolicies } from './assessment-definition-queries';

export default function AssessmentDefinitionsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  const policiesQuery = useAssessmentPolicies(organizationId);
  const assignmentsQuery = useAssessmentAssignments(organizationId);
  const assignments = assignmentsQuery.data?.items ?? [];
  const policies = (policiesQuery.data?.items ?? []).filter((p) => p.effective_to === null);

  return (
    <Stack spacing={2}>
      <AssessmentDefinitionForm />
      {organizationId && assignments.length > 0 && (
        <AssessmentDefinitionList
          organizationId={organizationId}
          assignments={assignments}
          policies={policies}
        />
      )}
    </Stack>
  );
}
