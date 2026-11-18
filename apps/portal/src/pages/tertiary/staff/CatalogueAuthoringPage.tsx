/**
 * Staff: catalogue (feature 88, US-88.9; FR-019, FR-020, FR-021).
 *
 * Author immutable programme and course draft versions (components first,
 * so there is no programme/course cycle), review them into a manifest and
 * publish the reviewed closure atomically. A newly saved version of an item
 * already in the manifest resets its review: changing a referenced reviewed
 * version invalidates the attempt. Publish is disabled for editors without
 * the publisher capability. Online-only; role checks are presentation only.
 */
import { useCallback, useState } from 'react';
import { Box, Container, Stack, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { CatalogueManifestItem } from '@/lib/api/tertiary-staff';
import { CatalogueManifestPanel } from './CatalogueManifestPanel';
import { CourseDraftForm } from './CourseDraftForm';
import { ProgrammeDraftForm, type AuthoredDraft } from './ProgrammeDraftForm';
import { DeniedState, FormSkeleton, NeedsConnectionNotice, StaffSection } from './StaffStates';
import { CATALOGUE_EDITOR_ROLES, CATALOGUE_PUBLISHER_ROLES } from './staff-roles';

/** Adds or replaces one authored draft in the manifest, unreviewed. */
export function withAuthoredDraft(items: CatalogueManifestItem[], draft: AuthoredDraft): CatalogueManifestItem[] {
  const next: CatalogueManifestItem = { kind: draft.kind, id: draft.key, reviewed: false, depends_on: draft.dependsOn };
  const index = items.findIndex((i) => i.kind === draft.kind && i.id === draft.key);
  if (index === -1) return [...items, next];
  return items.map((item, i) => (i === index ? next : item));
}

export default function CatalogueAuthoringPage() {
  const { isLoading, hasAnyRole, getCurrentOrganizationId } = useAuth();
  const online = useOnlineStatus();
  const organizationId = getCurrentOrganizationId();
  const [items, setItems] = useState<CatalogueManifestItem[]>([]);
  const onAuthored = useCallback((draft: AuthoredDraft) => setItems((prev) => withAuthoredDraft(prev, draft)), []);

  if (isLoading) {
    return (
      <Container maxWidth="lg" sx={{ py: 3 }}>
        <FormSkeleton rows={6} />
      </Container>
    );
  }
  const canEdit = hasAnyRole([...CATALOGUE_EDITOR_ROLES]);
  const canPublish = hasAnyRole([...CATALOGUE_PUBLISHER_ROLES]);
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
            Author course versions first, then programmes that reference them. Review every item, then publish the
            closure as one effective-dated manifest. Learners keep the versions they registered against.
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
        <StaffSection
          id="catalogue-manifest"
          title="Review and publish"
          description="Publication succeeds only for the exact, fully reviewed closure; otherwise nothing is published."
        >
          <CatalogueManifestPanel
            organizationId={organizationId}
            online={online}
            canPublish={canPublish}
            items={items}
            onItemsChange={setItems}
          />
        </StaffSection>
      </Stack>
    </Container>
  );
}
