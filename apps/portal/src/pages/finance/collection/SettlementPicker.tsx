/**
 * B1229-AC1: the payment to reverse (and, AC-8, to correct) is chosen from the recorded settlements
 * (GET finance/ledger-reports/settlements, BP-FIN-VIEW-001), never typed. The
 * pages of one visit share the first page's `as_of` cohort. A payment already
 * chosen (from the settlement screen's link) stays chosen when the list does
 * not hold it or cannot be loaded.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import { useInfiniteQuery } from '@tanstack/react-query';
import { formatLedgerMoney } from '@/pages/finance/adjustments/components/money-format-helper';
import { getLedgerReport } from '@/lib/api/financial/finance-adjustments/client';
import type { FinanceAdjustmentsFailure } from '@/lib/api/financial/finance-adjustments/errors';
import type { LedgerReport, ReportRow } from '@/lib/api/financial/finance-adjustments/types';
import { TARGET_SX } from './CollectionStates.helpers';
import { PickerFailure, type PickerFailureKind } from './PickerFailure';

type Cursor = { after: string; as_of: string } | null;

const failureKind = (failure: FinanceAdjustmentsFailure): PickerFailureKind => {
  if (failure.code.startsWith('RELEASE')) return 'disabled';
  return failure.kind === 'denied' ? 'denied' : 'error';
};

const optionLabel = (row: ReportRow): string =>
  `${row.reference} · ${row.kind} · received ${row.captured_on} · ${formatLedgerMoney(row.money)}`;

async function readPage(cursor: Cursor): Promise<LedgerReport> {
  const result = await getLedgerReport('settlements', { limit: 100, ...(cursor ?? {}) });
  if (!result.ok) throw result.failure;
  return result.value;
}

export function SettlementPicker({
  value,
  onChange,
  label = 'Payment to reverse',
  id = 'reversal-settlement',
  error,
}: {
  value: string;
  onChange: (settlementId: string) => void;
  label?: string;
  id?: string;
  error?: string;
}) {
  const query = useInfiniteQuery<
    LedgerReport,
    FinanceAdjustmentsFailure,
    { pages: LedgerReport[] },
    readonly string[],
    Cursor
  >({
    queryKey: ['finance-collection', 'reversal-settlements'],
    queryFn: ({ pageParam }) => readPage(pageParam),
    initialPageParam: null,
    getNextPageParam: (last) =>
      last.next_cursor ? { after: last.next_cursor, as_of: last.as_of } : null,
    retry: false,
  });
  const rows = query.data?.pages.flatMap((page) => page.rows) ?? [];
  const unlisted = value !== '' && !rows.some((row) => row.settlement_id === value);
  const help = query.isPending
    ? 'Loading recorded payments…'
    : query.isSuccess && rows.length === 0
      ? 'No recorded payments'
      : 'Recorded cash and bank payments';

  return (
    <Box>
      {query.isError && (
        <PickerFailure kind={failureKind(query.error)} onRetry={() => void query.refetch()} />
      )}
      <TextField
        id={id}
        select
        fullWidth
        required
        label={label}
        error={Boolean(error)}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        helperText={error ?? help}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
      >
        <option value="">Choose a payment</option>
        {unlisted && <option value={value}>{`Payment from the link (reference …${value.slice(-8)})`}</option>}
        {rows.map((row) => (
          <option key={row.settlement_id} value={row.settlement_id}>
            {optionLabel(row)}
          </option>
        ))}
      </TextField>
      {query.hasNextPage && (
        <Button
          onClick={() => void query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          sx={TARGET_SX}
        >
          Show more payments
        </Button>
      )}
    </Box>
  );
}
