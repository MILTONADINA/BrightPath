import Box from '@mui/material/Box';
import Button from '@mui/material/Button';

type InvoiceDetailState = 'loading' | 'error' | 'not-found' | 'ready';

interface ResolveInvoiceDetailStateInput {
  isLoading: boolean;
  isError: boolean;
  error: unknown;
  hasInvoice: boolean;
}

function responseStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  return (error as { response?: { status?: number } }).response?.status;
}

export function resolveInvoiceDetailState({
  isLoading,
  isError,
  error,
  hasInvoice,
}: ResolveInvoiceDetailStateInput): InvoiceDetailState {
  if (isLoading) return 'loading';
  if (isError && responseStatus(error) !== 404) return 'error';
  if (!hasInvoice) return 'not-found';
  return 'ready';
}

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
