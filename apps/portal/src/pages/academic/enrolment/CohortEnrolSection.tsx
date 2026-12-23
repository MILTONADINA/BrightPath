/**
 * The enrolment acts on the Classes and Cohorts screen (feature 31 FR-039). The
 * live capability projection is the only presentation input: without
 * BP-ENROLMENT-CREATE-001 nothing is rendered and nothing is read. The backend
 * authorizes every call.
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, CircularProgress, Stack } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits, soleGrantSchool } from '@/pages/admin/role-grants/grant-access';
import { fetchGrants } from '@/pages/admin/role-grants/grants-api';
import type { CohortVersion } from '@/lib/api/academic-versions';
import { EnrolmentPolicyPanel } from '../EnrolmentPolicyPanel';
import { EnrolLearnerForm } from './EnrolLearnerForm';
import { ENROLMENT_CREATE_OPERATION, LOAD_FAILED } from './enrolment-acts.strings';

type SectionProps = { cohorts: CohortVersion[]; online: boolean };

export function CohortEnrolSection(props: SectionProps) {
  const projection = useCapabilityProjection();
  if (!projectionAdmits(projection, ENROLMENT_CREATE_OPERATION)) return null;
  return <EnrolmentActs {...props} />;
}

function EnrolmentActs({ cohorts, online }: SectionProps) {
  const { profile, getCurrentOrganizationId } = useAuth();
  const profileSchool = getCurrentOrganizationId();
  const ownGrants = useQuery({
    queryKey: ['grant-own-school', profile?.tenant_id, profile?.id],
    queryFn: () => fetchGrants({ page: 1, limit: 100, principalId: profile?.id ?? '', status: 'active' }),
    enabled: !profileSchool && !!profile?.id,
    staleTime: 0,
    retry: false,
  });
  const organizationId = profileSchool ?? (ownGrants.data ? soleGrantSchool(ownGrants.data.data) : null);
  const [kinds, setKinds] = useState<string[]>([]);

  if (ownGrants.isError) {
    return (
      <Alert
        severity="error"
        role="alert"
        sx={{ mt: 3 }}
        action={
          <Button onClick={() => void ownGrants.refetch()} sx={{ minBlockSize: 48 }}>
            Retry
          </Button>
        }
      >
        {LOAD_FAILED}
      </Alert>
    );
  }
  if (ownGrants.isLoading) return <CircularProgress aria-label="Loading your school" />;
  if (!organizationId) {
    return (
      <Alert severity="info" sx={{ mt: 3 }}>
        Enrolment works in one school at a time, and your access does not name exactly one.
      </Alert>
    );
  }

  return (
    <Stack spacing={4} sx={{ mt: 4, maxWidth: 560 }}>
      <EnrolmentPolicyPanel
        organizationId={organizationId}
        onPublished={(policy) => setKinds(policy.prerequisite_kinds)}
      />
      <EnrolLearnerForm
        key={organizationId}
        organizationId={organizationId}
        cohorts={cohorts}
        kinds={kinds}
        online={online}
      />
    </Stack>
  );
}
