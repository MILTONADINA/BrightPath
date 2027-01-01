import { Alert, Button, Card, CardContent, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { listBillingPeriods, minorAmount, type BillingPeriod } from '@/lib/api/billing-periods';

const day = (value: string) => value.slice(0, 10);

function PeriodCard({ row }: { row: BillingPeriod }) {
  return (
    <Card variant="outlined" component="article" sx={{ overflowWrap: 'anywhere' }}>
      <CardContent>
        <Typography component="h3" variant="h6">
          {row.invoice_number}
        </Typography>
        <Typography>
          {day(row.starts_at)} to {day(row.ends_at)} (UTC)
        </Typography>
        <Typography>
          {minorAmount(row.currency, row.amount_minor)} for {row.learner_count} learners
        </Typography>
        {row.practice_only && <Typography variant="body2">Practice only. Not a bill.</Typography>}
      </CardContent>
    </Card>
  );
}

/** The stored periods of one school. The parent remounts it for another school. */
export function PeriodList({ actor, tenantId, schoolId }: { actor: string; tenantId: string; schoolId: string }) {
  const [cursors, setCursors] = useState<string[]>([]);
  const after = cursors[cursors.length - 1];
  const list = useQuery({
    queryKey: ['billing-periods', actor, tenantId, schoolId, after ?? ''],
    queryFn: () => listBillingPeriods(tenantId, schoolId, after),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (list.isError) return <Alert severity="error">The billing periods could not be read.</Alert>;
  if (!list.data) return <Typography role="status">Loading billing periods…</Typography>;
  const next = list.data.next_after;
  return (
    <Stack spacing={2}>
      {!list.data.items.length && <Typography>No billing periods are stored for this school.</Typography>}
      {list.data.items.map((row) => (
        <PeriodCard key={row.id} row={row} />
      ))}
      <Stack direction="row" justifyContent="space-between">
        <Button disabled={!after} onClick={() => setCursors(cursors.slice(0, -1))}>
          Previous
        </Button>
        <Button disabled={!next} onClick={() => next && setCursors([...cursors, next])}>
          Next
        </Button>
      </Stack>
    </Stack>
  );
}
