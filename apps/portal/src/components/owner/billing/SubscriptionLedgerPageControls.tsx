import { Box } from '@mui/material';
import { Button } from '@/components/ui/button';

interface SubscriptionLedgerPageControlsProps {
  loaded: number;
  total?: number;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  noun: 'invoices' | 'payments';
  onLoadMore: () => void;
}

export function SubscriptionLedgerPageControls({
  loaded,
  total,
  hasMore,
  isLoadingMore,
  noun,
  onLoadMore,
}: SubscriptionLedgerPageControlsProps) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
      <Box sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
        Showing {loaded} of {total ?? '—'} {noun}
      </Box>
      {hasMore && (
        <Button variant="outline" onClick={onLoadMore} disabled={isLoadingMore}>
          {isLoadingMore ? `Loading older ${noun}…` : `Load older ${noun}`}
        </Button>
      )}
    </Box>
  );
}
