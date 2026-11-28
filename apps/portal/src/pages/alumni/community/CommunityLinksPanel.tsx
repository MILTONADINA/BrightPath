/**
 * Community links list and publish form (FR-009, US-47.6). Keyset pages of at
 * most 25 published links for the viewer's school; reported or withdrawn links
 * update in place so their exit path stays visible to staff.
 */

import * as React from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  fetchCommunityLinks,
  readAlumniCommunityError,
  type CommunityLink,
} from '@/lib/api/alumni-community';
import { COMMUNITY_MESSAGES, messageForCode } from './community-copy';
import { StatusNotice } from './community-ui';
import { TARGET_SX } from './community-ui.helpers';
import { CommunityLinkCard } from './CommunityLinkCard';
import { CommunityLinkForm } from './CommunityLinkForm';

const COMMUNITY_LINKS_QUERY_KEY = ['alumni', 'community-links'] as const;
const PAGE_SIZE = 25;

export function CommunityLinksPanel({
  organizationId,
  currentUserId,
}: {
  organizationId: string | null;
  currentUserId: string | null;
}) {
  const queryClient = useQueryClient();
  const [overrides, setOverrides] = React.useState<Record<string, { state: string; exit_path: string }>>({});
  const query = useInfiniteQuery({
    queryKey: COMMUNITY_LINKS_QUERY_KEY,
    queryFn: ({ pageParam }) => fetchCommunityLinks({ cursor: pageParam, limit: PAGE_SIZE }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
  });

  const links: CommunityLink[] = (query.data?.pages ?? [])
    .flatMap((p) => p.items)
    .map((l) => (overrides[l.id] ? { ...l, ...overrides[l.id] } : l));

  const onPublished = () => {
    void queryClient.invalidateQueries({ queryKey: COMMUNITY_LINKS_QUERY_KEY });
  };
  const onChanged = (linkId: string, state: string, exitPath: string) =>
    setOverrides((o) => ({ ...o, [linkId]: { state, exit_path: exitPath } }));

  return (
    <Stack spacing={2}>
      <CommunityLinkForm organizationId={organizationId} currentUserId={currentUserId} onPublished={onPublished} />
      <Box component="section" aria-labelledby="community-links-heading">
        <Typography id="community-links-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
          Published community links
        </Typography>
        {query.isLoading && (
          <Box role="status" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            <CircularProgress size={20} aria-hidden /> <Typography variant="body2">Loading community links...</Typography>
          </Box>
        )}
        {query.isError && (
          <Stack spacing={1}>
            <StatusNotice
              testId="community-links-error"
              message={messageForCode(readAlumniCommunityError(query.error).code, COMMUNITY_MESSAGES)}
            />
            <Box><Button sx={TARGET_SX} onClick={() => void query.refetch()}>Try again</Button></Box>
          </Stack>
        )}
        {query.isSuccess && links.length === 0 && (
          <Typography variant="body2" color="text.secondary">No community links are published for this school.</Typography>
        )}
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' } }}>
          {links.map((link) => (
            <CommunityLinkCard key={link.id} link={link} currentUserId={currentUserId} onChanged={onChanged} />
          ))}
        </Box>
        {query.hasNextPage && (
          <Box sx={{ mt: 2 }}>
            <Button sx={TARGET_SX} variant="outlined" onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
              {query.isFetchingNextPage ? 'Loading...' : 'Show more links'}
            </Button>
          </Box>
        )}
      </Box>
    </Stack>
  );
}
