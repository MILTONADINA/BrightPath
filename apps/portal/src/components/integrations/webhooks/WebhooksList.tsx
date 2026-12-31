/**
 * FR-013 redacted webhook list: destination host only (never the full URL,
 * path or query), events, a status chip with text, last delivery outcome and
 * key age. Row actions: verify, rotate secret, enable/disable, revoke and
 * view deliveries. Every control is disabled while offline (online-only).
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { WebhookSubscriptionView } from '@/lib/api/integrations/webhook-subscriptions';
import { deliveryChip, keyAgeLabel, statusChip } from './webhook-view-helpers';

export type WebhookRowAction = 'verify' | 'rotate' | 'enable' | 'disable' | 'revoke' | 'deliveries';

export interface WebhooksListProps {
  webhooks: WebhookSubscriptionView[];
  offline: boolean;
  busyId: string | null;
  onAction: (action: WebhookRowAction, webhook: WebhookSubscriptionView) => void;
}

function lastOutcome(webhook: WebhookSubscriptionView): string {
  if (webhook.last_delivery_status === undefined) return 'See deliveries';
  if (webhook.last_delivery_status === null) return 'No deliveries yet';
  return deliveryChip(webhook.last_delivery_status).label;
}

export function WebhooksList({ webhooks, offline, busyId, onAction }: WebhooksListProps) {
  return (
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table size="small" aria-label="Webhooks">
        <TableHead>
          <TableRow>
            <TableCell>Destination host</TableCell>
            <TableCell>Events</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Last delivery</TableCell>
            <TableCell>Key age</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {webhooks.map((webhook) => {
            const chip = statusChip(webhook.status);
            const revoked = webhook.status === 'REVOKED';
            const disabled = offline || revoked || busyId === webhook.id;
            return (
              <TableRow key={webhook.id} data-testid="webhook-row">
                <TableCell sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                  {webhook.destination_host}
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                    {webhook.events.map((event) => (
                      <Chip key={event} size="small" variant="outlined" label={webhook.withdrawn_events?.includes(event) ? `${event} — withdrawn, no new events` : event} />
                    ))}
                  </Box>
                </TableCell>
                <TableCell>
                  <Chip size="small" label={chip.label} color={chip.color} />
                </TableCell>
                <TableCell>{lastOutcome(webhook)}</TableCell>
                <TableCell>{keyAgeLabel(webhook.key_created_at)}</TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end', flexWrap: 'wrap', rowGap: 1 }}>
                    {webhook.status === 'PENDING_VERIFICATION' && (
                      <Button size="small" disabled={disabled} onClick={() => onAction('verify', webhook)}>
                        Verify
                      </Button>
                    )}
                    <Button size="small" disabled={disabled} onClick={() => onAction('rotate', webhook)}>
                      Rotate secret
                    </Button>
                    {webhook.status === 'ACTIVE' && (
                      <Button size="small" disabled={disabled} onClick={() => onAction('disable', webhook)}>
                        Disable
                      </Button>
                    )}
                    {webhook.status === 'DISABLED' && (
                      <Button size="small" disabled={disabled} onClick={() => onAction('enable', webhook)}>
                        Enable
                      </Button>
                    )}
                    <Button
                      size="small"
                      color="error"
                      disabled={disabled}
                      onClick={() => onAction('revoke', webhook)}
                    >
                      Revoke
                    </Button>
                    <Button
                      size="small"
                      disabled={offline}
                      onClick={() => onAction('deliveries', webhook)}
                      aria-label={`View deliveries for ${webhook.destination_host}`}
                    >
                      Deliveries
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
