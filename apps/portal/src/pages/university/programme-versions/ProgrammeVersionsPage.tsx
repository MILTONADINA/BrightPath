/**
 * STRUCT-PROG (J084): one person drafts a programme version, the school's named
 * approver publishes it. The server decides who may do either.
 */
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { ReadFailure, WriteFailure } from '@/components/tertiary/request-feedback';
import { useAuth } from '@/contexts/AuthContext';
import { listProgrammeDrafts, publishProgramme } from '@/lib/api/academic-programmes';
import { ProgrammeDraftForm } from './ProgrammeDraftForm';

function Drafts({ organizationId }: { organizationId: string }) {
  const client = useQueryClient();
  const drafts = useInfiniteQuery({
    queryKey: ['programme-versions', 'drafts', organizationId],
    queryFn: ({ pageParam }) => listProgrammeDrafts(organizationId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_cursor ?? undefined,
  });
  // The draft id is the key, so a retry of the same publication replays.
  const publish = useMutation({
    mutationFn: (draftId: string) => publishProgramme(draftId, organizationId, `publish-${draftId}`),
    onSuccess: () => client.invalidateQueries({ queryKey: ['programme-versions'] }),
  });

  if (drafts.isError) return <ReadFailure error={drafts.error} onRetry={() => void drafts.refetch()} />;
  if (drafts.isPending) return <Typography role="status">Loading drafts</Typography>;
  const items = drafts.data.pages.flatMap((page) => page.items);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <WriteFailure error={publish.error} />
      {items.length === 0 && <Typography>No programme drafts yet.</Typography>}
      {items.map((draft) => (
        <Card key={draft.id} variant="outlined">
          <CardContent sx={{ display: 'grid', gap: 1 }}>
            <Typography variant="h6" component="h3">{`${draft.code} - ${draft.name}`}</Typography>
            <Typography variant="body2">
              {`${draft.program_type}, ${draft.duration_years} years, ${draft.total_credits} credits, ${
                draft.is_offered ? 'offered' : 'not offered'
              }, from ${new Date(draft.effective_from).toLocaleString()}`}
            </Typography>
            {draft.published_version_no === null ? (
              <Button
                variant="outlined"
                disabled={publish.isPending}
                onClick={() => publish.mutate(draft.id)}
                sx={{ minHeight: 48, justifySelf: 'start' }}
              >
                Publish
              </Button>
            ) : (
              <Typography variant="body2">{`Published as version ${draft.published_version_no}`}</Typography>
            )}
          </CardContent>
        </Card>
      ))}
      {drafts.hasNextPage && (
        <Button onClick={() => void drafts.fetchNextPage()} sx={{ minHeight: 48 }}>
          Load more
        </Button>
      )}
    </Box>
  );
}

export default function ProgrammeVersionsPage() {
  const { getCurrentOrganizationId } = useAuth();
  const organizationId = getCurrentOrganizationId();
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, display: 'grid', gap: 3, maxWidth: 900 }}>
      <Typography variant="h4" component="h1">Programme versions</Typography>
      {organizationId ? (
        <>
          <Typography variant="h5" component="h2">Draft a version</Typography>
          <ProgrammeDraftForm organizationId={organizationId} />
          <Typography variant="h5" component="h2">Drafts</Typography>
          <Drafts organizationId={organizationId} />
        </>
      ) : (
        <Typography role="alert">Choose a school first.</Typography>
      )}
    </Box>
  );
}
