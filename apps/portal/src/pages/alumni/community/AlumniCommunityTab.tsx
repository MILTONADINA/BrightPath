/**
 * Community tab (FR-008, FR-009, US-47.5, US-47.6): external community links
 * with owner, notices and exit, and the moderated-only news/forum/gallery
 * availability panel.
 */

import Stack from '@mui/material/Stack';
import { useAuth } from '@/contexts/AuthContext';
import { CommunityLinksPanel } from './CommunityLinksPanel';
import { CommunitySpacePanel } from './CommunitySpacePanel';

export function AlumniCommunityTab() {
  const { getCurrentOrganizationId, user } = useAuth();
  const organizationId = getCurrentOrganizationId() ?? null;
  const currentUserId = user?.id ?? null;
  return (
    <Stack spacing={3}>
      <CommunitySpacePanel />
      <CommunityLinksPanel organizationId={organizationId} currentUserId={currentUserId} />
    </Stack>
  );
}
