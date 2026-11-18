/**
 * Forum Detail (feature 67, BPB-LMS-DISCUSSION-UNLOCKING; FR-001, US-67.1,
 * US-67.2, US-67.3, US-67.4).
 *
 * Lists the published topics the server returns from
 * GET /lms/forums/:forumId/topics (keyset-paged, server-filtered to the
 * caller's current audience) and shows the selected topic's thread from
 * GET /lms/topics/:id/contributions. The selection is kept in the `topic`
 * search parameter so a topic link still opens it. Every reply, moderation and
 * curation control in the thread renders only when the server grants it.
 * A malformed id answers the same neutral state as a denied one: no
 * existence leak.
 */

import { useEffect, useRef, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { PageHeader } from '@/components/shared/PageHeader';
import { DiscussionOfflineBanner } from '@/components/lms/discussion/DiscussionOfflineBanner';
import { LmsOfflineBanner } from '@/components/lms-offline/LmsOfflineBanner';
import { ThreadView } from '@/components/lms/discussion/ThreadView';
import { TopicList } from '@/components/lms/topics/TopicList';
import { useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { lmsTopicKeys, useLmsForumTopics } from '@/hooks/queries/useLmsTopics';
import type { LmsForumPage } from '@/lib/api/lms/topics';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function NotAvailable() {
  return (
    <Alert severity="info">
      <AlertTitle>Discussion not available</AlertTitle>
      This discussion is not available to you. If you think this is wrong, ask your school administrator.
    </Alert>
  );
}

export default function ForumDetail() {
  const { forumId = '' } = useParams<{ forumId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const validForum = UUID.test(forumId);
  const topicParam = searchParams.get('topic') ?? '';
  const topicId = UUID.test(topicParam) ? topicParam : '';
  const topics = useLmsForumTopics(validForum ? forumId : '');
  // The forum's name comes only from the server's forum list already in the
  // cache (when the user arrived from it); this page issues no extra read.
  const queryClient = useQueryClient();
  const forum =
    queryClient
      .getQueryData<InfiniteData<LmsForumPage>>(lmsTopicKeys.forums())
      ?.pages.flatMap((p) => p.items)
      .find((f) => f.id === forumId) ?? null;
  const threadHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const focusThread = useRef(false);

  useEffect(() => {
    // After a selection, move focus to the thread heading so keyboard and
    // screen-reader users land on the content they chose.
    if (focusThread.current && topicId) {
      focusThread.current = false;
      threadHeadingRef.current?.focus();
    }
  }, [topicId]);

  const select = (id: string) => {
    focusThread.current = true;
    const next = new URLSearchParams(searchParams);
    next.set('topic', id);
    setSearchParams(next);
  };

  let thread: ReactNode;
  if (topicParam && !topicId) {
    thread = <NotAvailable />;
  } else if (topicId) {
    thread = <ThreadView topicId={topicId} />;
  } else {
    thread = (
      <Typography color="text.secondary" component="p">
        Choose a topic to read its discussion.
      </Typography>
    );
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
        >
          Back to forums
        </Button>
      </Box>

      <PageHeader
        title={forum?.title ?? 'Discussion Forum'}
        description={forum?.description ?? 'Course discussion topics'}
      />
      <DiscussionOfflineBanner />
      {/* Feature 69 FR-006: LMS offline state. */}
      <LmsOfflineBanner />

      {!validForum ? (
        <NotAvailable />
      ) : (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { md: 'minmax(240px, 1fr) 2fr' }, alignItems: 'start' }}>
          <Box component="section" aria-labelledby="forum-topics-heading" sx={{ display: 'grid', gap: 1 }}>
            <Typography id="forum-topics-heading" component="h2" variant="h6">
              Topics
            </Typography>
            <TopicList query={topics} selectedId={topicId || null} onSelect={select} />
          </Box>
          <Box component="section" aria-labelledby="forum-thread-heading" sx={{ display: 'grid', gap: 1 }}>
            <Typography
              id="forum-thread-heading"
              ref={threadHeadingRef}
              tabIndex={-1}
              component="h2"
              variant="h6"
              sx={{ outline: 'none' }}
            >
              Discussion
            </Typography>
            {thread}
          </Box>
        </Box>
      )}
    </Box>
  );
}
