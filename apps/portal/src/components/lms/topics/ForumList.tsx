/**
 * Forum list (feature 67, FR-001, US-67.1). Renders exactly the forums the
 * server returns from GET /lms/forums (keyset-paged, server-filtered to the
 * caller's current audience): loading skeleton, "No topics yet." empty state,
 * an error Alert with retry, and one denied state for both "not found" and
 * "not allowed", so the page never reveals whether a forum exists. The
 * browser never filters forums for authority.
 */

import { useMemo } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import ForumIcon from '@mui/icons-material/Forum';
import { useLmsForums } from '@/hooks/queries/useLmsTopics';
import type { LmsForumView } from '@/lib/api/lms/topics';
import { discussionRefusal } from '../discussion/discussionErrors';
import { ForumTopicCard } from './ForumTopicCard';

export interface ForumListProps {
  onOpen: (forumId: string) => void;
}

/** Distinct courses of the loaded forums, for the course-scoped Module access section. */
export function coursesOf(forums: readonly LmsForumView[]): { id: string; label: string }[] {
  const seen = new Map<string, string>();
  for (const f of forums) {
    if (f.course_id && !seen.has(f.course_id)) {
      seen.set(f.course_id, f.course_title || `Course ${f.course_id.slice(0, 8)}`);
    }
  }
  return [...seen].map(([id, label]) => ({ id, label }));
}

function ForumListSkeleton() {
  return (
    <Box
      aria-busy="true"
      aria-label="Loading forums"
      sx={{ display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}
    >
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} variant="rounded" height={160} />
      ))}
    </Box>
  );
}

export function useLoadedForums() {
  const query = useLmsForums();
  const forums = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);
  return { query, forums };
}

export function ForumList({ onOpen }: ForumListProps) {
  const { query, forums } = useLoadedForums();

  if (query.isLoading) return <ForumListSkeleton />;

  if (query.isError) {
    const refusal = discussionRefusal(query.error);
    if (refusal.kind === 'denied') {
      return (
        <Alert severity="info">
          <AlertTitle>Discussions not available</AlertTitle>
          {refusal.message}
        </Alert>
      );
    }
    if (refusal.kind === 'unavailable') {
      return (
        <Alert severity="info">
          <AlertTitle>Not available yet</AlertTitle>
          Discussions are not available for your school in this release.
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
        <AlertTitle>Could not load the forums</AlertTitle>
        {refusal.message}
      </Alert>
    );
  }

  if (forums.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 6, color: 'text.secondary' }}>
        <ForumIcon sx={{ height: 48, width: 48, mb: 2, opacity: 0.3 }} aria-hidden="true" />
        <Typography component="p">No topics yet.</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box
        component="ul"
        aria-label="Forums"
        sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 2, gridTemplateColumns: { lg: 'repeat(3, 1fr)' } }}
      >
        {forums.map((forum) => (
          <li key={forum.id}>
            <ForumTopicCard forum={forum} onOpen={onOpen} />
          </li>
        ))}
      </Box>
      {query.hasNextPage && (
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
            {query.isFetchingNextPage ? 'Loading…' : 'Load more forums'}
          </Button>
        </Box>
      )}
    </Box>
  );
}

export default ForumList;
