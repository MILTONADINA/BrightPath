/** J126: platform operators draft and publish institution schema variants. */
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import { fetchVariantDrafts, fetchVariantPublications } from '@/lib/api/schema-variants';
import { VariantDraftForm } from './VariantDraftForm';
import { VariantDraftList } from './VariantDraftList';
import { variantRefusal } from './variant-words';

export default function SchemaVariantsPage() {
  const drafts = useInfiniteQuery({
    queryKey: ['schema-variants', 'drafts'],
    queryFn: ({ pageParam }) => fetchVariantDrafts(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });
  const publications = useInfiniteQuery({
    queryKey: ['schema-variants', 'publications'],
    queryFn: ({ pageParam }) => fetchVariantPublications(pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });
  const refresh = () => {
    void drafts.refetch();
    void publications.refetch();
  };
  const published = publications.data?.pages.flatMap((p) => p.rows) ?? [];
  const failed = drafts.error ?? publications.error;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 720 }}>
      <Typography variant="h4" component="h1">Schema variants</Typography>
      {failed ? (
        <Alert severity="error" role="alert" action={<Button onClick={refresh} sx={{ minHeight: 48 }}>Try again</Button>}>
          {variantRefusal(failed) === 'This could not be saved. Check the details and try again.'
            ? 'Could not load. Try again.'
            : variantRefusal(failed)}
        </Alert>
      ) : drafts.isLoading || publications.isLoading ? (
        <CircularProgress aria-label="Loading schema variants" />
      ) : (
        <>
          <VariantDraftForm publications={published} onSaved={refresh} />
          <VariantDraftList drafts={drafts.data?.pages.flatMap((p) => p.rows) ?? []} publications={published}
            onPublished={refresh} />
          {drafts.hasNextPage ? (
            <Button onClick={() => void drafts.fetchNextPage()} sx={{ minHeight: 48 }}>Show more drafts</Button>
          ) : null}
          {publications.hasNextPage ? (
            <Button onClick={() => void publications.fetchNextPage()} sx={{ minHeight: 48 }}>Load more publications</Button>
          ) : null}
        </>
      )}
    </Box>
  );
}
