import { useState } from 'react';
import { Button, CircularProgress, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { allocationHistory, formatAllocationMoney, type RestrictedFund, type RestrictedFundAllocation } from '@/lib/api/fund-allocations';
import FundAllocationDialog from '../FundAllocationDialog';
import { ReadFailure } from './SettlementPicker';

interface Props { school: string; person: string; fund: RestrictedFund; close: () => void }

export default function AllocationHistory({ school, person, fund, close }: Props) {
  const [pages, setPages] = useState<string[]>([]);
  const [selected, select] = useState<RestrictedFundAllocation | null>(null);
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  const after = pages[pages.length - 1];
  const query = useQuery({
    queryKey: ['fund-history', school, person, fund.id, after],
    queryFn: () => allocationHistory(school, fund.id, after), retry: false, gcTime: 0,
  });
  const next = query.data?.next_cursor;
  return <Stack spacing={1} component="section" aria-label="Allocation history">
    <Typography variant="h6" component="h2">{fund.name} — allocation history</Typography>
    <Button disabled={pending} onClick={close}>Close history</Button>
    {pending && !open && <Button onClick={() => setOpen(true)}>Resume correction</Button>}
    {query.isPending || query.isFetching ? <CircularProgress aria-label="Loading allocations" /> : query.isError ?
      <ReadFailure error={query.error} onRetry={() => void query.refetch()} /> : <>
        {!query.data.data.length && <Typography>No allocations on this page.</Typography>}
        {query.data.data.map(row => <Stack key={row.id}>
          <Typography>{formatAllocationMoney(row.amount_minor, row.currency)} · {new Date(row.created_at).toLocaleString()}</Typography>
          <Typography>{row.corrects_id ? `Correction of ${row.corrects_id}` : `Allocation ${row.id}`}</Typography>
          {!row.corrects_id && <Button disabled={pending} onClick={() => { select(row); setOpen(true); }}>Correct allocation</Button>}
        </Stack>)}
        <Button disabled={pending || !pages.length} onClick={() => setPages(pages.slice(0, -1))}>Previous allocations</Button>
        <Button disabled={pending || !next} onClick={() => next && setPages([...pages, next])}>Next allocations</Button>
      </>}
    {selected && <FundAllocationDialog open={open} organizationId={school} pending={pending} onPendingChange={setPending}
      onClose={() => { setOpen(false); if (!pending) select(null); }}
      correctAllocation={{ id: selected.id, currency: selected.currency, amountMinor: selected.amount_minor, fundId: selected.fund_id }}
      onCorrected={() => void query.refetch()} />}
  </Stack>;
}
