/**
 * features/feature-52 FR-004 (/communication/message-exports): ask with a
 * reason, approve another person's request, read your own approved export.
 */
import { useState } from 'react';
import { Alert, Box, Button, List, ListItem, ListItemText, Stack, Typography } from '@mui/material';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import {
  approveMessageExport,
  exportErrorText,
  fetchMessageExports,
  type MessageExport,
} from '@/lib/api/comm-message-export';
import { useDeskList } from '../dispatch/useDeskList';
import { ExportContentView } from './ExportContentView';
import { ExportRequestForm } from './ExportRequestForm';

function Exports({ school }: { school: string }) {
  const client = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const { query, items } = useDeskList<MessageExport>(['exports', school], (c) => fetchMessageExports(school, c));
  const approve = useMutation({
    mutationFn: (row: MessageExport) => approveMessageExport(row.id, school, row.version),
    onSettled: () => client.invalidateQueries({ queryKey: ['comm-dispatch-desk', 'exports', school] }),
  });

  return (
    <section aria-label="Export requests">
      <Typography variant="h6" component="h2">Requests</Typography>
      {query.isError ? <Alert severity="error">The requests could not be read.</Alert> : null}
      {approve.isError ? <Alert severity="error">{exportErrorText(approve.error)}</Alert> : null}
      <List>
        {items.map((row) => (
          <ListItem key={row.id} disableGutters sx={{ display: 'block' }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <ListItemText
                primary={row.reason}
                secondary={`${row.mine ? 'Asked by you' : 'Asked by another person'}, ${row.state.toLowerCase()}`}
              />
              {!row.mine && row.state === 'REQUESTED' ? (
                <Button disabled={approve.isPending} onClick={() => approve.mutate(row)}>Approve</Button>
              ) : null}
              {row.mine && (row.state === 'READY' || row.state === 'PARTIAL') ? (
                <Button onClick={() => setOpen(open === row.id ? null : row.id)}>
                  {open === row.id ? 'Close' : 'Read'}
                </Button>
              ) : null}
            </Stack>
            {open === row.id ? <ExportContentView id={row.id} school={school} /> : null}
          </ListItem>
        ))}
      </List>
      {query.hasNextPage ? <Button onClick={() => void query.fetchNextPage()}>Older requests</Button> : null}
    </section>
  );
}

export default function MessageExportPage() {
  const school = useAuth().getCurrentOrganizationId?.() ?? null;
  return (
    <Box sx={{ maxWidth: 'md', mx: 'auto', p: 3, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Typography variant="h4" component="h1">Message exports</Typography>
      {school ? (
        <Stack key={school} spacing={3}>
          <ExportRequestForm school={school} />
          <Exports school={school} />
        </Stack>
      ) : (
        <Alert severity="info">Choose a school first.</Alert>
      )}
    </Box>
  );
}
