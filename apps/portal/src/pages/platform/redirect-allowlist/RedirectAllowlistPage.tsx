/**
 * Feature 33 FR-032: the platform operator's redirect allowlist. One operator
 * saves a draft, a different one publishes it. The portal gate is presentation
 * only; the backend decides authority and asks for the step-up.
 */
import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, MenuItem, Skeleton, Stack, TextField, Typography } from '@mui/material';
import { useStepUp } from '@/components/web-session/useStepUp';
import { DraftForm, EndForm, PublishForm } from './RedirectAllowlistForms';
import { ReadFailure } from './ReadFailure';
import {
  SURFACES, fetchDrafts, fetchInForce, fetchVersions, sendWrite, writeError,
  type Surface, type Write,
} from './redirect-allowlist-api';

const KEY = 'platform-redirect-allowlist';

export default function RedirectAllowlistPage() {
  const [surface, setSurface] = useState<Surface>('portal');
  const client = useQueryClient();
  const { runWithStepUp } = useStepUp();
  const inForce = useQuery({ queryKey: [KEY, 'in-force', surface], queryFn: () => fetchInForce(surface) });
  const drafts = useInfiniteQuery({
    queryKey: [KEY, 'drafts', surface],
    queryFn: ({ pageParam }) => fetchDrafts(surface, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
  });
  const versions = useInfiniteQuery({
    queryKey: [KEY, 'versions', surface],
    queryFn: ({ pageParam }) => fetchVersions(surface, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.has_more ? last.next_cursor : undefined),
  });
  const write = useMutation({
    mutationFn: (request: Write) => runWithStepUp('PLATFORM_ROLE_GRANT', () => sendWrite(request)),
    retry: false,
    onSettled: () => client.invalidateQueries({ queryKey: [KEY] }),
  });
  const published = versions.data?.pages.flatMap((page) => page.data) ?? [];
  const latest = published[0]?.version ?? 0;
  // Only the newest draft written against the latest version can be published.
  const open = drafts.data?.pages.flatMap((page) => page.data).filter((draft) => draft.base_version === latest).slice(0, 1) ?? [];
  const listed = inForce.data?.origins ?? [];
  const failed = [inForce, drafts, versions].filter((read) => read.isError);
  const loading = inForce.isPending || drafts.isPending || versions.isPending;
  return (
    <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 900, mx: 'auto' }}>
      <Stack spacing={3}>
        <Typography variant="h4" component="h1">Redirect allowlist</Typography>
        <Typography>The addresses the platform may send a person back to after sign-in and other steps.</Typography>
        <TextField select label="Surface" value={surface} onChange={(event) => {
          write.reset();
          setSurface(event.target.value as Surface);
        }}>
          {SURFACES.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
        </TextField>
        <Box aria-live="polite">
          {write.isSuccess && (
            <Alert severity="success">
              {{ draft: 'Draft saved. It is not in force yet.', publish: 'Published. The list is in force.',
                end: 'Address ended.' }[write.variables.kind]}
            </Alert>
          )}
          {write.isError && <Alert severity="error" role="alert">{writeError(write.error)}</Alert>}
        </Box>
        {failed.length > 0 ? (
          <ReadFailure error={failed[0].error} retry={() => failed.forEach((read) => void read.refetch())} />
        ) : loading ? (
          <Skeleton aria-label="Loading the redirect allowlist" height={120} />
        ) : (
          <>
            <Box component="section" aria-label="In force now">
              <Typography variant="h5" component="h2">In force now</Typography>
              {inForce.data?.available ? (
                <ul>{inForce.data.origins?.map((origin) => <li key={origin}>{origin}</li>)}</ul>
              ) : (
                <Typography>No published list. The earlier rules apply.</Typography>
              )}
              {listed.length === 0 && (
                <Typography>With no address listed for the web portal, only the product own address is accepted.</Typography>
              )}
            </Box>
            {listed.length > 0 && (
              <EndForm key={`end-${surface}`} surface={surface} origins={listed} version={latest}
                busy={write.isPending} send={write.mutate} />
            )}
            <DraftForm key={`draft-${surface}`} surface={surface} baseVersion={latest} busy={write.isPending} send={write.mutate} />
            {open.length === 0 && <Typography>No drafts are waiting to be published.</Typography>}
            <PublishForm key={`publish-${surface}`} drafts={open} busy={write.isPending} send={write.mutate} />
            {drafts.hasNextPage && (
              <Button sx={{ minHeight: 48 }} onClick={() => void drafts.fetchNextPage()}>Load more drafts</Button>
            )}
            <Box component="section" aria-label="Published versions">
              <Typography variant="h5" component="h2">Published versions</Typography>
              {published.length === 0 ? <Typography>No versions have been published.</Typography> : (
                <ul>
                  {published.map((version) => (
                    <li key={version.id}>
                      {`Version ${version.version}, ${new Date(version.published_at).toLocaleString()}: ${version.reason}`}
                    </li>
                  ))}
                </ul>
              )}
              {versions.hasNextPage && (
                <Button sx={{ minHeight: 48 }} onClick={() => void versions.fetchNextPage()}>Load more versions</Button>
              )}
            </Box>
          </>
        )}
      </Stack>
    </Box>
  );
}
