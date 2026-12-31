/**
 * J160-AUTHORITY-DATA: drafts not yet published, with everything a second
 * person publishes. Your own draft and one a newer version overtook offer no
 * publish action.
 */
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import {
  fetchDrafts,
  publishDraft,
  type AuthorityDraft,
  type DraftFamily,
} from './authorityDraftsApi';
import { DraftReadFailure, DraftWriteFailure } from './draftFeedback';

function Held({ text }: { text: string }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      <InfoOutlinedIcon fontSize="small" aria-hidden />
      <Typography variant="body2">{text}</Typography>
    </Box>
  );
}

function Content({ draft }: { draft: AuthorityDraft }) {
  const { content } = draft;
  return (
    <>
      {content.jurisdiction_country && (
        <Typography variant="body2">
          Country {content.jurisdiction_country}, in force from {content.effective_from}
        </Typography>
      )}
      {content.competencies && (
        <Typography variant="body2">
          Competencies: {content.competencies.map((c) => `${c.code} ${c.title}`).join('; ')}
        </Typography>
      )}
      {content.result_terms && (
        <Typography variant="body2">
          Result terms: {content.result_terms.map((t) => `${t.term} ${t.label}`).join('; ')}
        </Typography>
      )}
    </>
  );
}

export function AuthorityDraftList({
  family,
  organizationId,
}: {
  family: DraftFamily;
  organizationId: string;
}) {
  const client = useQueryClient();
  const query = useInfiniteQuery({
    queryKey: ['authority-rules', 'drafts', family, organizationId],
    queryFn: ({ pageParam }) => fetchDrafts(family, organizationId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
  });
  const publish = useMutation({
    mutationFn: (draft: AuthorityDraft) => publishDraft(family, draft, organizationId),
    onSettled: () => client.invalidateQueries({ queryKey: ['authority-rules'] }),
  });

  if (query.isLoading) return <CircularProgress size={24} aria-label="Loading drafts" />;
  if (query.isError) {
    return <DraftReadFailure error={query.error} onRetry={() => void query.refetch()} />;
  }
  const drafts = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <Box sx={{ display: 'grid', gap: 1.5 }}>
      <Typography variant="subtitle1" component="h3">
        Drafts waiting to be published
      </Typography>
      {drafts.length === 0 && <Typography variant="body2">No draft is waiting.</Typography>}
      {drafts.map((draft) => (
        <Paper key={draft.id} variant="outlined" sx={{ p: 2, display: 'grid', gap: 0.5 }}>
          <Typography variant="subtitle2">
            {draft.subject_name}, version {draft.base_version_no + 1}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {draft.source_document_ref}, dated {draft.source_document_date}. Recorded by the school.
          </Typography>
          <Content draft={draft} />
          {!draft.current ? (
            <Held text="A newer version was published. Draft again from it." />
          ) : draft.authored_by_caller ? (
            <Held text="You drafted this. Another person publishes it." />
          ) : (
            <Button
              variant="outlined"
              aria-label={`Publish ${draft.subject_name}`}
              disabled={publish.isPending}
              onClick={() => publish.mutate(draft)}
              sx={{ minHeight: 48, justifySelf: 'start' }}
            >
              Publish
            </Button>
          )}
        </Paper>
      ))}
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} sx={{ minHeight: 48 }}>
          Show more drafts
        </Button>
      )}
      <DraftWriteFailure error={publish.error} />
    </Box>
  );
}
