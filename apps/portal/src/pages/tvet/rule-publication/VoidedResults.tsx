/** J162: the results approving an invalidation would void, shown before the decision. */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { ReadFailure } from '@/components/tertiary/request-feedback';
import type { useVoidedResults } from './useVoidedResults';

export function VoidedResultList({ results }: { results: ReturnType<typeof useVoidedResults> }) {
  if (results.isError)
    return <ReadFailure error={results.error} onRetry={() => void results.refetch()} />;
  if (results.isPending) return <Typography role="status">Loading what this voids</Typography>;
  const [first] = results.data.pages;
  const citing = first.total - 1;
  return (
    <Box>
      <Typography variant="subtitle2">Approving voids 1 result.</Typography>
      <Typography variant="body2">
        {citing === 0
          ? 'No award decision cites it.'
          : `${citing} award ${citing === 1 ? 'decision cites' : 'decisions cite'} it. Approving does not change ${citing === 1 ? 'it' : 'them'}; a follow-up review is needed.`}
      </Typography>
      {first.requested_by && (
        <Typography variant="body2">{`Asked by ${first.requested_by}`}</Typography>
      )}
      <Box component="ul" sx={{ m: 0, pl: 3 }}>
        {results.data.pages
          .flatMap((page) => page.data)
          .map((row) => (
            <Typography key={row.id} component="li" variant="body2">
              {`${row.kind === 'award_decision' ? 'Cites it, not changed' : 'Voided'}: ${row.learner}: ${row.name}, ${row.result} (recorded by ${row.recorded_by ?? 'an unnamed account'})`}
            </Typography>
          ))}
      </Box>
      {results.hasNextPage && (
        <Button onClick={() => void results.fetchNextPage()} sx={{ minHeight: 48 }}>
          Show more results
        </Button>
      )}
    </Box>
  );
}
