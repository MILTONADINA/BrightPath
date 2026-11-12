/**
 * Topic list of one forum (feature 67, FR-001, US-67.1). Renders exactly the
 * published topics the server returns from GET /lms/forums/:forumId/topics
 * (keyset-paged, server-filtered to the caller's current audience; the only
 * unpublished topic it may list is the caller's own draft, labelled so).
 * Selecting a topic is a plain button with `aria-current`; the page then
 * shows that topic's thread. State is carried by text, never colour alone.
 */

import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import ForumIcon from '@mui/icons-material/Forum';
import LockIcon from '@mui/icons-material/Lock';
import type { useLmsForumTopics } from '@/hooks/queries/useLmsTopics';
import type { LmsTopicSummary } from '@/lib/api/lms/topics';
import { discussionRefusal } from '../discussion/discussionErrors';

export interface TopicListProps {
  query: ReturnType<typeof useLmsForumTopics>;
  selectedId: string | null;
  onSelect: (topicId: string) => void;
}

function excerptOf(topic: LmsTopicSummary): string {
  return topic.excerpt?.trim() || 'Topic';
}

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ''
    : d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function TopicList({ query, selectedId, onSelect }: TopicListProps) {
  if (query.isLoading) {
    return (
      <Box aria-busy="true" aria-label="Loading topics" sx={{ display: 'grid', gap: 1 }}>
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} variant="rounded" height={56} />
        ))}
      </Box>
    );
  }

  if (query.isError) {
    const refusal = discussionRefusal(query.error);
    if (refusal.kind === 'denied' || refusal.kind === 'unavailable') {
      return (
        <Alert severity="info">
          <AlertTitle>{refusal.kind === 'denied' ? 'Discussion not available' : 'Not available yet'}</AlertTitle>
          {refusal.message}
        </Alert>
      );
    }
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void query.refetch()}>
            Try again
          </Button>
        }
      >
        <AlertTitle>Could not load the topics</AlertTitle>
        {refusal.message}
      </Alert>
    );
  }

  const topics = query.data?.pages.flatMap((p) => p.items) ?? [];
  if (topics.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
        <ForumIcon sx={{ height: 48, width: 48, mb: 2, opacity: 0.3 }} aria-hidden="true" />
        <Typography component="p">No topics yet.</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box component="ul" aria-label="Topics" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1 }}>
        {topics.map((topic) => {
          const selected = topic.id === selectedId;
          return (
            <li key={topic.id}>
              <Button
                fullWidth
                variant={selected ? 'contained' : 'outlined'}
                color={selected ? 'primary' : 'inherit'}
                aria-current={selected ? 'true' : undefined}
                onClick={() => onSelect(topic.id)}
                sx={{ justifyContent: 'flex-start', textAlign: 'start', textTransform: 'none', minHeight: 48, gap: 1, flexWrap: 'wrap' }}
              >
                <Box component="span" sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  {excerptOf(topic)}
                </Box>
                <Box component="span" sx={{ display: 'flex', gap: 1, alignItems: 'center', fontSize: '0.75rem' }}>
                  {!topic.published && <Chip size="small" label="Your draft (not published)" variant="outlined" />}
                  {topic.locked && <Chip size="small" icon={<LockIcon aria-hidden />} label="Locked" variant="outlined" />}
                  <span>{when(topic.created_at)}</span>
                </Box>
              </Button>
            </li>
          );
        })}
      </Box>
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          {query.isFetchingNextPage ? 'Loading…' : 'Load more topics'}
        </Button>
      )}
    </Box>
  );
}

export default TopicList;
