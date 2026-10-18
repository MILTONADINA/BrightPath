export type InvoiceDetailState = 'loading' | 'error' | 'not-found' | 'ready';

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
