/**
 * Forum Detail — one discussion thread with its server-applied moderation
 * state (feature 67, BPB-LMS-DISCUSSION-UNLOCKING; US-67.2, US-67.3, US-67.4).
 *
 * The thread is read from GET /lms/topics/:id/contributions and every reply,
 * moderation and curation action is one server-authorized transition. The
 * topic is selected by the `topic` search parameter. The backend has no
 * forum topic-list read yet (open question OQ-67-P5), so without a topic the
 * page shows an unavailable state instead of guessing.
 */

import type { ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { ErrorState } from '@/components/shared/ErrorState';
import { PageHeader } from '@/components/shared/PageHeader';
import { ThreadView } from '@/components/lms/discussion/ThreadView';
import { useDiscussionForums } from '@/hooks/queries/useLMS';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ForumDetail() {
  const { forumId } = useParams<{ forumId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const topicId = searchParams.get('topic') ?? '';

  const { data: forums } = useDiscussionForums({});
  const forum = forums?.find((f) => f.id === forumId);

  if (!forumId) {
    return <ErrorState title="Forum not found" message="No forum was specified." />;
  }

  let body: ReactNode;
  if (!topicId) {
    body = (
      <Alert severity="info">
        <AlertTitle>Topic list not available yet</AlertTitle>
        Open a topic from a link that names it. Listing the topics of a forum is not available in this release.
      </Alert>
    );
  } else if (!UUID.test(topicId)) {
    // Same answer as a denied or missing thread: no existence leak.
    body = (
      <Alert severity="info">
        <AlertTitle>Discussion not available</AlertTitle>
        This discussion is not available to you. If you think this is wrong, ask your school administrator.
      </Alert>
    );
  } else {
    body = <ThreadView topicId={topicId} />;
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <Button
          variant="text"
          size="small"
          startIcon={<ArrowBackIcon />}
          onClick={() => {
            void navigate('/lms/forums');
          }}
          aria-label="Back to forums"
        >
          Back
        </Button>
      </Box>

      <PageHeader
        title={forum?.title ?? 'Discussion Forum'}
        description={forum?.description ?? 'Course discussion thread'}
      />

      {body}
    </Box>
  );
}
