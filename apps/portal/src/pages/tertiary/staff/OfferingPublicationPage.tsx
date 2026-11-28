/**
 * Staff: offerings (feature 88, US-88.8; FR-016, FR-017, FR-018).
 *
 * Publish an offering from exact catalogue/programme/period versions with
 * bounded capacity, manage lecturer assignments with the workload projection,
 * and place learners in sections under the programme policy. Online-only:
 * every action goes to the NestJS backend and nothing is queued offline.
 * Role checks here are presentation only; the backend capability grants and
 * school scope decide every action.
 */
import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Container, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { LecturerAssignmentPanel } from './LecturerAssignmentPanel';
import { OfferingPublishForm } from './OfferingPublishForm';
import { SectionPlacementPanel } from './SectionPlacementPanel';
import { DeniedState, FormSkeleton, NeedsConnectionNotice, StaffSection } from './StaffStates';
import { OFFERING_STAFF_ROLES } from './staff-roles';
import { WorkloadProjectionPanel } from './WorkloadProjectionPanel';
import { workloadQueryKey } from './WorkloadProjectionPanel.helpers';

export default function OfferingPublicationPage() {
  const { isLoading, hasAnyRole, getCurrentOrganizationId } = useAuth();
  const online = useOnlineStatus();
  const queryClient = useQueryClient();
  const [workloadStaffId, setWorkloadStaffId] = useState('');
  const organizationId = getCurrentOrganizationId();

  const onAssignmentChanged = useCallback(
    (staffId: string) => {
      if (!organizationId) return;
      void queryClient.invalidateQueries({ queryKey: workloadQueryKey(organizationId, staffId) });
      setWorkloadStaffId(staffId);
    },
    [organizationId, queryClient],
  );

  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <FormSkeleton rows={6} />
      </Container>
    );
  }
  if (!organizationId || !hasAnyRole([...OFFERING_STAFF_ROLES])) {
    return (
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <DeniedState />
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 3 }}>
      <Stack spacing={3}>
        <Box>
          <Typography variant="h4" component="h1" gutterBottom>
            Offerings
          </Typography>
          <Typography color="text.secondary">
            Publish offerings from exact catalogue, programme and period versions, assign lecturers under the
            effective workload rule, and place learners in sections when the programme policy allows it.
          </Typography>
        </Box>
        <NeedsConnectionNotice online={online} />
        <StaffSection
          id="publish-offering"
          title="Publish an offering"
          description="Each failing condition refuses only this publication; nothing is published partially."
        >
          <OfferingPublishForm organizationId={organizationId} online={online} />
        </StaffSection>
        <StaffSection
          id="lecturer-assignments"
          title="Lecturer assignments"
          description="Assignments are checked against the effective workload rule. A department title alone grants nothing."
        >
          <LecturerAssignmentPanel organizationId={organizationId} online={online} onChanged={onAssignmentChanged} />
        </StaffSection>
        <StaffSection
          id="workload-projection"
          title="Workload projection"
          description="Current course count, teaching credits and weekly contact hours with rule and source versions."
        >
          <WorkloadProjectionPanel
            organizationId={organizationId}
            online={online}
            staffId={workloadStaffId}
            onStaffIdChange={setWorkloadStaffId}
          />
        </StaffSection>
        <StaffSection
          id="section-placement"
          title="Section placement"
          description="Only the authorised allocator can place learners under cohort or administrator placement."
        >
          <SectionPlacementPanel organizationId={organizationId} online={online} />
        </StaffSection>
      </Stack>
    </Container>
  );
}
