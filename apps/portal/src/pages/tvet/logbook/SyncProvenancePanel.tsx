/**
 * Offline sync provenance (US-92.7). The server records each synced entry
 * with a stable client identity, device id and per-device sequence. Anything
 * a device holds that the server has not acknowledged is NOT saved, and this
 * panel never presents it as saved.
 *
 * The per-device acknowledgement read (`log-sync/devices`) is a learner-door
 * route today. Staff are denied by default: the panel states that plainly and
 * points to the device-loss case, which carries the server-held count.
 */

import Alert from '@mui/material/Alert';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { LogDeviceAckPage } from './logbook-wire-types';

export function DeviceAckTable({ page }: { page: LogDeviceAckPage }) {
  if (page.items.length === 0) {
    return (
      <Typography variant="body2">
        The server has acknowledged no synced entries. Nothing authored offline is saved yet.
      </Typography>
    );
  }
  return (
    <>
      <Table size="small" aria-label="Server-acknowledged entries per device">
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">Device</TableCell>
            <TableCell component="th" scope="col">Highest acknowledged sequence</TableCell>
            <TableCell component="th" scope="col">Entries saved on server</TableCell>
            <TableCell component="th" scope="col">Last received by server</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {page.items.map((d) => (
            <TableRow key={d.device_id}>
              <TableCell>{d.device_id}</TableCell>
              <TableCell>{d.last_acknowledged_seq}</TableCell>
              <TableCell>{d.acknowledged_entries}</TableCell>
              <TableCell>{d.last_server_received_at}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
        Entries on a device that are not counted here are not saved on the server.
        {page.has_more ? ' More devices exist beyond this page.' : ''}
      </Typography>
    </>
  );
}

interface SyncProvenancePanelProps {
  /** Device acknowledgements, when the caller may read them; undefined for staff. */
  devices?: LogDeviceAckPage;
}

export function SyncProvenancePanel({ devices }: SyncProvenancePanelProps) {
  return (
    <Paper component="section" aria-labelledby="sync-heading" variant="outlined" sx={{ p: 2 }}>
      <Typography id="sync-heading" variant="h6" component="h2" sx={{ mb: 1 }}>
        Offline sync provenance
      </Typography>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Entries listed above are the versions the server holds. A sync with the same identity and
        content returns the same version; different content or an out-of-order sequence is refused
        as an explicit conflict and nothing is overwritten.
      </Typography>
      {devices ? (
        <DeviceAckTable page={devices} />
      ) : (
        <Alert severity="info" role="status" data-testid="device-ack-denied">
          Per-device sync details are visible to the learner only. A lost device is recorded as a
          device-loss case below, with the number of entries the server actually holds.
        </Alert>
      )}
    </Paper>
  );
}
