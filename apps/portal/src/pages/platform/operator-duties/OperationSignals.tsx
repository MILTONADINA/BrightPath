/**
 * Feature 55: the redacted production signal snapshot (GET /ops/signals), for a
 * rostered operator holding ops.signals.read. Aggregates only; read only.
 */
import { useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { PagedTable } from './PagedTable';
import { fetchSignals, type SignalSnapshot } from './operator-duties-api';
import { useKeysetList } from './useKeysetList';

type Series = SignalSnapshot['signals'][number];

export default function OperationSignals() {
  const fetch = useCallback(async () => {
    const snapshot = await fetchSignals();
    return { data: snapshot.signals, meta: { hasMore: false, nextCursor: null } };
  }, []);
  const list = useKeysetList<Series>(fetch);
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h5" component="h1">
        Production signals
      </Typography>
      <PagedTable
        label="Production signals"
        headings={['Signal', 'Labels', 'Count', 'Sum', 'Max', 'Owner', 'Runbook']}
        rows={list.rows.map((s, index) => ({
          id: `${s.name}-${index}`,
          cells: [
            s.name,
            Object.entries(s.labels)
              .map(([k, v]) => `${k}=${v}`)
              .join(', '),
            String(s.count),
            String(s.sum),
            String(s.max),
            s.owner,
            s.runbook,
          ],
        }))}
        list={list}
        empty="No signal has been recorded."
      />
    </Box>
  );
}
