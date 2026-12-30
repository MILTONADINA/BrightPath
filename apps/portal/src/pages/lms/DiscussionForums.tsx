/**
 * Discussion Forums (feature 67, BPB-LMS-DISCUSSION-UNLOCKING; FR-001,
 * US-67.1, FR-014, US-67.6).
 *
 * Lists the forums the server returns from GET /lms/forums (keyset-paged and
 * server-filtered to the caller's current audience). Topics are created only
 * through the feature-67 draft/publish flow on each forum card; the legacy
 * "create forum" body is retired. Online-only in release 1: the offline
 * banner says unsaved replies are lost and nothing is queued.
 *
 * OPEN QUESTION (OQ-67-P6): the spec declares only DiscussionForums and
 * ForumDetail as surfaces, so the course-scoped "Module access" section
 * (sequential unlocking) is mounted here, keyed by the selected course,
 * instead of on a course page. No new route is added.
 */

import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import { PageHeader } from '@/components/shared/PageHeader';
import { DiscussionOfflineBanner } from '@/components/lms/discussion/DiscussionOfflineBanner';
import { LmsOfflineBanner } from '@/components/lms-offline/LmsOfflineBanner';
import { ForumList } from '@/components/lms/topics/ForumList';
import { coursesOf, useLoadedForums } from '@/components/lms/topics/ForumList.helpers';
import { ModuleAccessSection } from '@/components/lms/unlocking/ModuleAccessSection';
import { useAuth } from '@/contexts/AuthContext';

export default function DiscussionForums() {
  const navigate = useNavigate();
  const { getCurrentOrganizationId } = useAuth();
  // Same query as the list below (shared cache), used only to offer the
  // courses the server already returned; nothing is read twice.
  const { forums } = useLoadedForums();
  const courses = coursesOf(forums);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Discussion Forums"
        description="Course discussions you can take part in"
      />
      <DiscussionOfflineBanner />
      {/* Feature 69 FR-006: LMS offline state. */}
      <LmsOfflineBanner />
      <ForumList
        onOpen={(forumId) => {
          void navigate(`/lms/forums/${encodeURIComponent(forumId)}`);
        }}
      />
      <ModuleAccessSection courses={courses} organizationId={getCurrentOrganizationId() ?? null} />
    </Box>
  );
}
