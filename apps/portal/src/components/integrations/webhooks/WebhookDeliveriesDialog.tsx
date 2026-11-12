/**
 * FR-013 delivery history drill-down: attempt, status class, latency and the
 * indeterminate flag only. No payload, URL or secret is fetched or shown.
 * FAILED rows may be selected and replayed (<= 100 per call) under their
 * original event and delivery identity (API Requirements, webhook.replay).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useWebhookDeliveries } from '@/hooks/useWebhookSubscriptions';
import { WEBHOOK_PAGE_MAX } from '@/lib/api/integrations/webhook-subscriptions';
import { deliveryChip, describeWebhookError, latencyLabel } from './webhook-view-helpers';

export interface WebhookDeliveriesDialogProps {
  webhookId: string | null;
  destinationHost: string;
  offline: boolean;
  onClose: () => void;
}

export function WebhookDeliveriesDialog({ webhookId, destinationHost, offline, onClose }: WebhookDeliveriesDialogProps) {
  const history = useWebhookDeliveries(webhookId);
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const toggle = (id: string) =>
    setSelected((cur) =>
      cur.includes(id) ? cur.filter((x) => x !== id) : cur.length >= WEBHOOK_PAGE_MAX ? cur : [...cur, id],
    );

  const replay = () => {
    setNotice(null);
    history.replay.mutate(selected, {
      onSuccess: (r) => {
        setSelected([]);
        setNotice(`${r.replayed} ${r.replayed === 1 ? 'delivery' : 'deliveries'} queued for replay.`);
      },
    });
  };

  const listError = history.error ? describeWebhookError(history.error) : null;
  const replayError = history.replay.error ? describeWebhookError(history.replay.error) : null;

  return (
    <Dialog open={webhookId !== null} onClose={onClose} aria-labelledby="webhook-deliveries-title" fullWidth maxWidth="md">
      <DialogTitle id="webhook-deliveries-title">Deliveries to {destinationHost}</DialogTitle>
      <DialogContent>
        <Typography role="status" aria-live="polite" variant="body2" sx={{ mb: notice ? 1 : 0 }}>
          {notice}
        </Typography>
        {replayError && (
          <Alert severity="error" sx={{ mb: 1 }}>
            {replayError.message}
            {replayError.correlationId && ` Reference: ${replayError.correlationId}`}
          </Alert>
        )}
        {history.isLoading ? (
          <Skeleton variant="rectangular" height={160} aria-label="Loading deliveries" />
        ) : listError ? (
          <Alert severity="error">
            {listError.message}
            {listError.correlationId && ` Reference: ${listError.correlationId}`}
          </Alert>
        ) : history.rows.length === 0 ? (
          <Typography>No deliveries yet.</Typography>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Delivery history">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Typography component="span" sx={visuallyHidden}>Select for replay</Typography>
                  </TableCell>
                  <TableCell>Event</TableCell>
                  <TableCell>Attempt</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Status class</TableCell>
                  <TableCell>Latency</TableCell>
                  <TableCell>Indeterminate</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.rows.map((row) => {
                  const chip = deliveryChip(row.status);
                  const failed = row.status === 'FAILED';
                  return (
                    <TableRow key={row.delivery_id} data-testid="webhook-delivery-row">
                      <TableCell padding="checkbox">
                        {failed && (
                          <Checkbox
                            checked={selected.includes(row.delivery_id)}
                            onChange={() => toggle(row.delivery_id)}
                            disabled={offline}
                            slotProps={{ input: { 'aria-label': `Select ${row.event_type} attempt ${row.attempt} for replay` } }}
                          />
                        )}
                      </TableCell>
                      <TableCell>{row.event_type}</TableCell>
                      <TableCell>{row.attempt}</TableCell>
                      <TableCell>
                        <Chip size="small" label={chip.label} color={chip.color} />
                      </TableCell>
                      <TableCell>{row.status_class ?? 'n/a'}</TableCell>
                      <TableCell>{latencyLabel(row.latency_ms)}</TableCell>
                      <TableCell>{row.indeterminate ? 'Yes (outcome unknown)' : 'No'}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      <DialogActions>
        {history.hasNextPage && (
          <Button onClick={() => void history.fetchNextPage()} disabled={offline || history.isFetchingNextPage}>
            Load more
          </Button>
        )}
        <Button
          onClick={replay}
          disabled={offline || selected.length === 0 || history.replay.isPending}
        >
          Replay selected ({selected.length})
        </Button>
        <Button variant="contained" onClick={onClose}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
} as const;
