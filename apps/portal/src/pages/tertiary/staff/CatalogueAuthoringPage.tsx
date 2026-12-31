/**
 * Staff: catalogue (feature 88, US-88.9; FR-019, FR-020, FR-021).
 *
 * Author immutable programme and course draft versions (courses first, so
 * there is no programme/course cycle); another person reviews them into a
 * manifest and publishes the reviewed closure atomically. Each part shows only
 * to a holder of its stored capability; the server decides every request.
 * Online-only.
 */
import { useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Box, Container, Stack, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { CatalogueManifestPanel } from './CatalogueManifestPanel';
import { CourseDraftForm } from './CourseDraftForm';
import { ProgrammeDraftForm } from './ProgrammeDraftForm';
import { DeniedState, FormSkeleton, NeedsConnectionNotice, StaffSection } from './StaffStates';
import { STAFF_CHOICES_KEY } from './useStaffChoices';

export default function CatalogueAuthoringPage() {
  const { isLoading, getCurrentOrganizationId } = useAuth();
  const projection = useCapabilityProjection();
  const queryClient = useQueryClient();
  const online = useOnlineStatus();
  const organizationId = getCurrentOrganizationId();
  const onAuthored = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: [STAFF_CHOICES_KEY, organizationId] });
  }, [organizationId, queryClient]);

  if (isLoading || projection.status === 'loading') {
    return (
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <FormSkeleton rows={6} />
      </Container>
    );
  }
  const holds = (id: string) => projection.status === 'ready' && projection.admitted.has(id);
  const canEdit = holds('CURRICULUM_EDIT');
  const canPublish = holds('tertiary.programme.publish');
  if (!organizationId || !(canEdit || canPublish)) {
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
            Catalogue
          </Typography>
          <Typography color="text.secondary">
            Author course versions first, then programmes that use them. Another person reviews every item and
            publishes them together. Learners keep the versions they registered against.
          </Typography>
        </Box>
        <NeedsConnectionNotice online={online} />
        {canEdit ? (
          <>
            <StaffSection
              id="course-draft"
              title="Course draft version"
              description="A new version never rewrites an existing programme component association, offering or registration."
            >
              <CourseDraftForm organizationId={organizationId} online={online} onAuthored={onAuthored} />
            </StaffSection>
            <StaffSection
              id="programme-draft"
              title="Programme draft version"
              description="No title, duration, credit minimum, regulator or grading scale is assumed."
            >
              <ProgrammeDraftForm organizationId={organizationId} online={online} onAuthored={onAuthored} />
            </StaffSection>
          </>
        ) : null}
        {canPublish ? (
          <StaffSection
            id="catalogue-manifest"
            title="Review and publish"
            description="Publication succeeds only for the exact, fully reviewed closure; otherwise nothing is published."
          >
            <CatalogueManifestPanel organizationId={organizationId} online={online} />
          </StaffSection>
        ) : null}
      </Stack>
    </Container>
  );
}
