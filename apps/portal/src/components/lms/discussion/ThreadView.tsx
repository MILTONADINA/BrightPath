/**
 * Thread view (US-67.2, US-67.3, US-67.4). Renders the server's moderation
 * projection of one topic thread: loading skeleton, "No topics yet." empty
 * state, coded error, and one denied state for both "not found" and "not
 * allowed" so the page never reveals whether a thread exists. Moderation
 * outcomes are announced in a polite live region that is always mounted.
 */

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import ForumIcon from '@mui/icons-material/Forum';
import LockIcon from '@mui/icons-material/Lock';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useLmsThread } from '@/hooks/queries/useLmsDiscussion';
import type { LmsContributionView } from '@/lib/api/lms/discussion';
import { ContributionCard } from './ContributionCard';
import { CurationActions } from './CurationActions';
import { discussionRefusal } from './discussionErrors';
import { can, grantsFromThread, LMS_DISCUSSION_CAP } from './discussionGrants';
import { ReplyComposer } from './ReplyComposer';

export interface ThreadViewProps {
  topicId: string;
}

function LoadingState() {
  return (
    <Box aria-busy="true" aria-label="Loading discussion" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {[0, 1, 2].map((i) => (
        <Box key={i} sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Skeleton variant="text" width="30%" />
          <Skeleton variant="rounded" height={64} />
        </Box>
      ))}
    </Box>
  );
}

export function ThreadView({ topicId }: ThreadViewProps) {
  const thread = useLmsThread(topicId);
  const online = useOnlineStatus();
  const offline = !online;
  const [announcement, setAnnouncement] = useState('');
  const [learnedLocked, setLearnedLocked] = useState(false);
  const [parent, setParent] = useState<LmsContributionView | null>(null);

  const announce = useCallback((message: string) => setAnnouncement(message), []);
  const firstPage = thread.data?.pages[0];
  const grants = useMemo(() => grantsFromThread(firstPage), [firstPage]);
  const items = useMemo(() => thread.data?.pages.flatMap((p) => p.items) ?? [], [thread.data]);
  const threadState = firstPage?.thread ?? null;
  // The server's lock state wins when it is returned; otherwise a
  // THREAD_LOCKED refusal is the server telling us the thread is locked.
  const locked = threadState ? threadState.locked : learnedLocked;
  // Replies need the exact server-granted reply capability; a missing grant
  // list grants nothing (deny by default).
  const canReply = can(grants, LMS_DISCUSSION_CAP.REPLY);

  const liveRegion = (
    <Box role="status" aria-live="polite" aria-atomic="true">
      {announcement && (
        <Alert severity="info" role="none" onClose={() => setAnnouncement('')}>
          {announcement}
        </Alert>
      )}
    </Box>
  );

  let content: ReactNode;
  if (thread.isLoading) {
    content = <LoadingState />;
  } else if (thread.isError) {
    const refusal = discussionRefusal(thread.error);
    if (refusal.kind === 'denied') {
      content = (
        <Alert severity="info">
          <AlertTitle>Discussion not available</AlertTitle>
          {refusal.message}
        </Alert>
      );
    } else if (refusal.kind === 'unavailable') {
      content = (
        <Alert severity="info">
          <AlertTitle>Not available yet</AlertTitle>
          {refusal.message}
        </Alert>
      );
    } else {
      content = (
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void thread.refetch()}>
              Try again
            </Button>
          }
        >
          <AlertTitle>Could not load the discussion</AlertTitle>
          {refusal.message}
        </Alert>
      );
    }
  } else if (items.length === 0) {
    content = (
      <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
        <ForumIcon sx={{ height: 48, width: 48, mb: 2, opacity: 0.3 }} aria-hidden="true" />
        <Typography component="p">No topics yet.</Typography>
      </Box>
    );
  } else {
    content = (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <CurationActions
          topicId={topicId}
          target={{ kind: 'thread', thread: threadState }}
          grants={grants}
          offline={offline}
          announce={announce}
        />
        <Box component="ol" aria-label="Thread" sx={{ listStyle: 'none', m: 0, p: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {items.map((item) => (
            <li key={item.id}>
              <ContributionCard
                topicId={topicId}
                item={item}
                grants={grants}
                offline={offline}
                canReply={canReply && !locked}
                announce={announce}
                onReplyTo={setParent}
              />
            </li>
          ))}
        </Box>
        {thread.hasNextPage && (
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <Button onClick={() => void thread.fetchNextPage()} disabled={thread.isFetchingNextPage}>
              {thread.isFetchingNextPage ? 'Loading…' : 'Load more replies'}
            </Button>
          </Box>
        )}
        {!canReply && !locked && (
          <Typography component="p" variant="body2" color="text.secondary">
            You can read this discussion. Replying is not available to you here.
          </Typography>
        )}
        {!canReply && locked && (
          <Alert severity="info" icon={<LockIcon />}>
            <AlertTitle>This thread is locked</AlertTitle>
            Replies are closed. The permitted history stays readable.
          </Alert>
        )}
        {canReply && (
          <ReplyComposer
            topicId={topicId}
            locked={locked}
            offline={offline}
            parent={parent}
            onClearParent={() => setParent(null)}
            onLockedLearned={() => setLearnedLocked(true)}
            announce={announce}
          />
        )}
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      {liveRegion}
      {content}
    </Box>
  );
}
