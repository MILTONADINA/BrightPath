import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import type { InvoiceDetailState } from './invoice-detail-status';

export function InvoiceDetailLoadState({
  state,
  error,
  onRetry,
}: {
  state: Exclude<InvoiceDetailState, 'ready'>;
  error: unknown;
  onRetry: () => void;
}) {
  if (state === 'loading') return <div>Loading...</div>;
  if (state === 'not-found') return <div>Invoice not found</div>;

  const message =
    error instanceof Error
      ? error.message
      : 'The invoice service is unavailable.';
  return (
    <Box role="alert" sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box component="h1" sx={{ fontSize: '1.25rem', fontWeight: 700 }}>
        Unable to load invoice
      </Box>
      <Box component="p" sx={{ color: 'text.secondary' }}>
        {message}
      </Box>
      <Button
        variant="contained"
        onClick={onRetry}
        sx={{ alignSelf: 'flex-start' }}
      >
        Retry
      </Button>
    </Box>
  );
}
