/**
 * News, forum and gallery spaces (FR-008, US-47.5). A space is shown as
 * available ONLY when GET /alumni/community/:space reports `available: true`
 * for that exact space with a bound moderated service reference. Every other
 * answer (404 ALUMNI.COMMUNITY.SPACE_UNAVAILABLE, a disabled operation, a
 * network failure, a malformed body) renders the unavailable state. This panel
 * never offers posting, uploading or a forum/gallery of its own: content lives
 * in the accepted moderated service, so no unmoderated space can appear here.
 */

import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import BlockIcon from '@mui/icons-material/Block';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import {
  COMMUNITY_SPACES,
  fetchCommunitySpace,
  isModeratedSpaceAvailable,
  readAlumniCommunityError,
  type CommunitySpace,
} from '@/lib/api/alumni-community';
import { COMMUNITY_MESSAGES, SPACE_LABELS, messageForCode } from './community-copy';

export const communitySpaceQueryKey = (space: CommunitySpace) => ['alumni', 'community-space', space] as const;

function SpaceCard({ space }: { space: CommunitySpace }) {
  const query = useQuery({
    queryKey: communitySpaceQueryKey(space),
    queryFn: () => fetchCommunitySpace(space),
    retry: false,
    staleTime: 60_000,
  });
  const label = SPACE_LABELS[space];
  const available = query.isSuccess && isModeratedSpaceAvailable(space, query.data);

  let body: ReactNode;
  if (query.isLoading) {
    body = (
      <Box role="status" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <CircularProgress size={18} aria-hidden />
        <Typography variant="body2">Checking {label.toLowerCase()}...</Typography>
      </Box>
    );
  } else if (available && query.data) {
    body = (
      <Box role="status" sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }} data-testid={`community-space-${space}-available`}>
        <VerifiedUserOutlinedIcon aria-hidden color="success" />
        <Typography variant="body2">
          <strong>Available.</strong> Runs in the school&apos;s moderated service ({query.data.moderated_service_ref}).
          Posts and media are managed and moderated there.
        </Typography>
      </Box>
    );
  } else {
    const code = query.isError ? readAlumniCommunityError(query.error).code : null;
    const reason =
      code && code !== 'ALUMNI.COMMUNITY.SPACE_UNAVAILABLE'
        ? messageForCode(code, COMMUNITY_MESSAGES).text
        : COMMUNITY_MESSAGES['ALUMNI.COMMUNITY.SPACE_UNAVAILABLE'].text;
    body = (
      <Box role="status" sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }} data-testid={`community-space-${space}-unavailable`}>
        <BlockIcon aria-hidden color="disabled" />
        <Typography variant="body2">
          <strong>Unavailable.</strong> {reason}
        </Typography>
      </Box>
    );
  }

  return (
    <Paper variant="outlined" sx={{ p: 2, minHeight: 48 }} component="article" aria-label={label}>
      <Stack spacing={1}>
        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 600 }}>{label}</Typography>
        {body}
      </Stack>
    </Paper>
  );
}

export function CommunitySpacePanel() {
  return (
    <Box component="section" aria-labelledby="community-spaces-heading">
      <Typography id="community-spaces-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        News, forum and gallery
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        These spaces open only through an accepted moderated service with moderation staff in place. A gallery also
        needs approved media permissions.
      </Typography>
      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: 'repeat(3, minmax(0, 1fr))' } }}>
        {COMMUNITY_SPACES.map((space) => <SpaceCard key={space} space={space} />)}
      </Box>
    </Box>
  );
}
