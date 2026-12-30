/**
 * B1229-AC2: the fee to unwind is chosen from the chosen settlement's own
 * allocations (GET finance/settlements/:id/allocations), never typed. Amounts
 * are shown as the server stored them; nothing is summed here.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { useInfiniteQuery } from '@tanstack/react-query';
import { listSettlementAllocations } from './collection-api';
import { classifyCollectionError } from './collection-errors';
import type { AllocationPage } from './collection-types';
import { TARGET_SX } from './CollectionStates.helpers';
import { PickerFailure, type PickerFailureKind } from './PickerFailure';

const failureKind = (error: unknown): PickerFailureKind => {
  const { kind } = classifyCollectionError(error, { mutation: false });
  return kind === 'disabled' || kind === 'denied' ? kind : 'error';
};

/** One choice per allocated fee, listing each stored allocation amount. */
function feeOptions(lines: AllocationPage['data']) {
  const amounts = new Map<string, string[]>();
  for (const line of lines) {
    if (line.kind !== 'allocate') continue;
    amounts.set(line.obligation_id, [
      ...(amounts.get(line.obligation_id) ?? []),
      `${line.currency} ${line.amount}`,
    ]);
  }
  return [...amounts].map(([id, list]) => ({
    id,
    label: `Fee reference …${id.slice(-8)} · ${list.join(' + ')} applied`,
  }));
}

export function UnwindLinePicker({
  settlementId,
  value,
  onChange,
}: {
  settlementId: string;
  value: string;
  onChange: (obligationId: string) => void;
}) {
  const query = useInfiniteQuery({
    queryKey: ['finance-collection', 'reversal-allocations', settlementId],
    queryFn: ({ pageParam }) => listSettlementAllocations(settlementId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => (last.complete ? null : last.next_cursor),
    enabled: settlementId !== '',
    retry: false,
  });
  const options = feeOptions(query.data?.pages.flatMap((page) => page.data) ?? []);
  const help =
    settlementId === ''
      ? 'Choose the payment first'
      : query.isPending
        ? 'Loading applied fees…'
        : query.isSuccess && options.length === 0
          ? 'This payment is not applied to any fee'
          : 'Only when the amount is more than the unapplied value';

  return (
    <Box>
      {query.isError && (
        <PickerFailure kind={failureKind(query.error)} onRetry={() => void query.refetch()} />
      )}
      <TextField
        id="reversal-unwindObligation"
        select
        fullWidth
        label="Fee to unwind (optional)"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={settlementId === ''}
        helperText={help}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      >
        <option value="">None</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </TextField>
      {query.hasNextPage && (
        <Button
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          sx={TARGET_SX}
        >
          Show more applied fees
        </Button>
      )}
    </Box>
  );
}
