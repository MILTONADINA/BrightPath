import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

interface InvoiceContinuationControlsProps {
  fetchNextPage: () => unknown;
  hasNextPage?: boolean;
  isFetchingNextPage: boolean;
  loadMoreError: unknown;
  restartFromFirstPage?: () => unknown;
  snapshotConflict?: boolean;
}

export function InvoiceContinuationControls({
  fetchNextPage,
  hasNextPage,
  isFetchingNextPage,
  loadMoreError,
  restartFromFirstPage,
  snapshotConflict,
}: InvoiceContinuationControlsProps) {
  if (snapshotConflict) {
    return (
      <Box
        role="alert"
        sx={{
          alignItems: 'center',
          bgcolor: 'warning.lighter',
          borderRadius: 1,
          color: 'warning.dark',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 2,
          justifyContent: 'space-between',
          mt: 2,
          p: 2,
        }}
      >
        <Box component="span">
          The invoice list changed while older rows were loading. Restart to avoid showing a mixed snapshot.
        </Box>
        <Button variant="outlined" onClick={() => void restartFromFirstPage?.()}>
          Restart from first page
        </Button>
      </Box>
    );
  }

  if (loadMoreError) {
    return (
      <Box
        role="alert"
        sx={{
          alignItems: 'center',
          bgcolor: 'error.lighter',
          borderRadius: 1,
          color: 'error.main',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 2,
          justifyContent: 'space-between',
          mt: 2,
          p: 2,
        }}
      >
        <Box component="span">
          Could not load older invoices. The invoices already loaded are still available.
        </Box>
        <Button
          variant="outlined"
          disabled={isFetchingNextPage}
          onClick={() => void fetchNextPage()}
        >
          {isFetchingNextPage ? 'Retrying…' : 'Retry loading older invoices'}
        </Button>
      </Box>
    );
  }

  if (!hasNextPage) return null;

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
      <Button
        variant="outlined"
        disabled={isFetchingNextPage}
        onClick={() => void fetchNextPage()}
      >
        {isFetchingNextPage ? 'Loading older invoices…' : 'Load older invoices'}
      </Button>
    </Box>
  );
}
