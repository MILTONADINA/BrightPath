import { useState } from 'react';
import { Alert, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { mapError, readMap, type MapSummary } from '@/lib/api/entitlement-maps';

const local = (value: string) => new Date(value).toLocaleString();

export function OperationMapCard({ row, operator, busy, newest, publish }: {
  row: MapSummary; operator: string; busy: boolean; newest: boolean; publish: (version: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const own = row.drafted_by?.toLowerCase() === operator.toLowerCase();
  const draft = row.state === 'draft';
  const detail = useQuery({
    queryKey: ['operation-map', operator, row.map_version, row.state],
    queryFn: () => readMap(row.map_version),
    enabled: open, retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const title = `Version ${row.map_version}`;
  return (
    <Card variant="outlined" component="article" aria-label={title} sx={{ overflowWrap: 'anywhere' }}>
      <CardContent>
        <Stack spacing={1} alignItems="flex-start">
          <Chip label={draft ? 'Draft' : 'Published'} />
          <Typography component="h3" variant="h6">{title}</Typography>
          <Typography>Reason: {row.reason}</Typography>
          <Typography>Entries: {row.entry_count}</Typography>
          <Typography variant="body2">
            Drafted by {own ? 'you' : row.drafted_by ?? 'an unrecorded person'} · {local(row.drafted_at)}
          </Typography>
          {row.approved_by && row.approved_at && (
            <Typography variant="body2">Published by {row.approved_by} · {local(row.approved_at)}</Typography>
          )}
          <Button aria-expanded={open} onClick={() => setOpen(!open)} sx={{ minHeight: 48 }}>
            {open ? 'Hide entries' : 'Show entries'}
          </Button>
          {open && detail.isError && (
            <Alert severity="error" action={<Button onClick={() => void detail.refetch()}>Retry</Button>}>
              {mapError(detail.error)}
            </Alert>
          )}
          {open && detail.isPending && <Typography role="status">Loading entries…</Typography>}
          {open && detail.data?.entries.map((entry) => (
            <Typography key={`${entry.entitlement_key} ${entry.operation_id}`} variant="body2">
              {entry.entitlement_key} → {entry.operation_id}
            </Typography>
          ))}
          {open && detail.data && draft && (!newest ? (
            <Alert severity="info">A newer version replaces this draft.</Alert>
          ) : own ? (
            <Alert severity="info">A different operator must publish your draft.</Alert>
          ) : (
            <Button variant="outlined" disabled={busy || !row.drafted_by}
              onClick={() => publish(row.map_version)} sx={{ minHeight: 48 }}>
              Publish
            </Button>
          ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
