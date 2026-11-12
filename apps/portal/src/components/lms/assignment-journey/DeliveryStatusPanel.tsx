/**
 * US-64.1 delivery status: one row per (recipient, channel) with its state as text plus
 * icon. Delivery never changes the publication. "Retry delivery" is shown but disabled:
 * the backend exposes no retry-delivery route (open question), and the action must never
 * republish, so it is not wired to the publish route.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ReplayIcon from '@mui/icons-material/Replay';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { useAssignmentDeliveries } from '@/hooks/queries/useLmsAssignmentJourney';
import { DeliveryStateChip } from './JourneyChips';
import { JourneyEmptyState, JourneyErrorNotice, JourneyLoadingSkeleton, JourneyOfflineNotice } from './JourneyStateNotice';

const RETRY_STATES = new Set(['PENDING', 'INDETERMINATE', 'FAILED']);
const RETRY_UNAVAILABLE =
  'Retrying a delivery is not available yet. The publication stands; retrying never republishes.';

interface DeliveryStatusPanelProps {
  assignmentId: string;
  publicationId: string;
  title: string;
}

function shortRef(ref: string): string {
  return ref.length > 8 ? `…${ref.slice(-8)}` : ref;
}

export function DeliveryStatusPanel({ assignmentId, publicationId, title }: DeliveryStatusPanelProps) {
  const online = useOnlineStatus();
  const [cursors, setCursors] = useState<(string | undefined)[]>([undefined]);
  const cursor = cursors[cursors.length - 1];
  const deliveries = useAssignmentDeliveries(assignmentId, publicationId, cursor);
  const rows = deliveries.data?.data ?? [];
  const nextCursor = deliveries.data?.nextCursor ?? null;

  return (
    <Paper variant="outlined" sx={{ p: 2 }} component="section" aria-labelledby={`delivery-${publicationId}`}>
      <Typography id={`delivery-${publicationId}`} variant="h6" component="h2" sx={{ mb: 1 }}>
        Delivery status — {title}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
        Delivered means the message reached the learner’s inbox, not that it was read.
      </Typography>
      {!online && <JourneyOfflineNotice />}
      {online && deliveries.isLoading && <JourneyLoadingSkeleton label="Loading delivery status" />}
      {online && deliveries.error && (
        <JourneyErrorNotice error={deliveries.error} onRetry={() => void deliveries.refetch()} fallbackTitle="Could not load delivery status" />
      )}
      {online && deliveries.data && rows.length === 0 && <JourneyEmptyState message="No deliveries recorded yet" />}
      {online && rows.length > 0 && (
        <Table size="small" aria-label="Per-recipient delivery state">
          <TableHead>
            <TableRow>
              <TableCell>Recipient</TableCell>
              <TableCell>Channel</TableCell>
              <TableCell>State</TableCell>
              <TableCell>Updated</TableCell>
              <TableCell align="right">Action</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={`${row.recipientRef}:${row.channel}`}>
                <TableCell>
                  <Box component="span" aria-label={`Recipient reference ending ${row.recipientRef.slice(-8)}`}>{shortRef(row.recipientRef)}</Box>
                </TableCell>
                <TableCell>{row.channel === 'IN_APP' ? 'In-app' : row.channel}</TableCell>
                <TableCell><DeliveryStateChip state={row.state} /></TableCell>
                <TableCell>{new Date(row.updatedAt).toLocaleString()}</TableCell>
                <TableCell align="right">
                  {RETRY_STATES.has(row.state) && (
                    <Tooltip title={RETRY_UNAVAILABLE}>
                      <span>
                        <Button size="small" startIcon={<ReplayIcon aria-hidden />} disabled aria-label={`Retry delivery. ${RETRY_UNAVAILABLE}`}>
                          Retry delivery
                        </Button>
                      </span>
                    </Tooltip>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {online && (cursors.length > 1 || nextCursor) && (
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', mt: 1 }}>
          <Button size="small" disabled={cursors.length <= 1} onClick={() => setCursors((c) => c.slice(0, -1))}>Previous</Button>
          <Button size="small" disabled={!nextCursor} onClick={() => nextCursor && setCursors((c) => [...c, nextCursor])}>Next</Button>
        </Stack>
      )}
    </Paper>
  );
}
