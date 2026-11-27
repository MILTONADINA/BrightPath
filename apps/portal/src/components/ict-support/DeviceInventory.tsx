/**
 * Device inventory (spec Screen Requirements): minimized, cursor-paged rows;
 * register and correct-custody dialog for holders of `ict.inventory.write`
 * (presentation only); custody history drawer per device.
 */
import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { visuallyHidden } from '@mui/utils';
import { useIctCapabilities, useIctDevices } from '@/hooks/useITSupport';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { getDeviceStatusBadge } from '@/pages/support/it/ITTabContent.helpers';
import { ICT_CAPABILITIES, type IctDevice } from './ict-types';
import { shortRef } from './ict-format';
import { IctLoadMore, IctQueryState } from './IctViewStates';
import { ICT_TARGET_SX } from './IctViewStates.helpers';
import { DeviceDialog } from './DeviceDialog';
import { CustodyHistoryDrawer } from './CustodyHistoryDrawer';

type DialogState = { kind: 'closed' } | { kind: 'register' } | { kind: 'custody'; deviceId: string };

export function DeviceInventory() {
  const query = useIctDevices();
  const caps = useIctCapabilities();
  const online = useOnlineStatus();
  const [dialog, setDialog] = useState<DialogState>({ kind: 'closed' });
  const [historyFor, setHistoryFor] = useState<IctDevice | null>(null);
  const canWrite = caps.has(ICT_CAPABILITIES.inventoryWrite);
  // Always read the latest row so a conflict reload carries the new version.
  const custodyDevice = dialog.kind === 'custody' ? query.rows.find((d) => d.id === dialog.deviceId) ?? null : null;

  return (
    <Box component="section" aria-labelledby="ict-devices-heading">
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1, flexWrap: 'wrap' }}>
        <Typography id="ict-devices-heading" component="h2" variant="h6">Device inventory</Typography>
        {canWrite && (
          <Button variant="contained" onClick={() => setDialog({ kind: 'register' })} disabled={!online} sx={ICT_TARGET_SX}>
            Register device
          </Button>
        )}
      </Box>
      <IctQueryState query={query} label="devices" isEmpty={query.rows.length === 0}
        emptyTitle="No devices registered" emptyMessage="Registered school devices appear here.">
        <TableContainer>
          <Table size="small" aria-label="Devices">
            <TableHead>
              <TableRow>
                <TableCell scope="col">Asset tag</TableCell>
                <TableCell scope="col">Type</TableCell>
                <TableCell scope="col">Status</TableCell>
                <TableCell scope="col">Custodian</TableCell>
                <TableCell scope="col">Location</TableCell>
                <TableCell scope="col"><Box component="span" sx={visuallyHidden}>Actions</Box></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {query.rows.map((d) => (
                <TableRow key={d.id}>
                  <TableCell component="th" scope="row" sx={{ overflowWrap: 'anywhere' }}>{d.asset_tag}</TableCell>
                  <TableCell>{d.type}</TableCell>
                  <TableCell>{getDeviceStatusBadge(d.status)}</TableCell>
                  <TableCell>{d.current_custodian_id ? shortRef(d.current_custodian_id) : 'Nobody'}</TableCell>
                  <TableCell>{d.location || 'Not recorded'}</TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      <Button size="small" onClick={() => setHistoryFor(d)} sx={ICT_TARGET_SX}
                        aria-label={`Custody history for ${d.asset_tag}`}>History</Button>
                      {canWrite && (
                        <Button size="small" variant="outlined" disabled={!online} sx={ICT_TARGET_SX}
                          onClick={() => setDialog({ kind: 'custody', deviceId: d.id })}
                          aria-label={`Correct custody for ${d.asset_tag}`}>Correct custody</Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <IctLoadMore hasNextPage={query.hasNextPage} isFetchingNextPage={query.isFetchingNextPage}
          fetchNextPage={query.fetchNextPage} label="devices" />
      </IctQueryState>
      {dialog.kind === 'register' && (
        <DeviceDialog key="register" open device={null} onClose={() => setDialog({ kind: 'closed' })} />
      )}
      {dialog.kind === 'custody' && custodyDevice && (
        <DeviceDialog key={custodyDevice.id} open device={custodyDevice} onClose={() => setDialog({ kind: 'closed' })} />
      )}
      <CustodyHistoryDrawer device={historyFor} onClose={() => setHistoryFor(null)} />
    </Box>
  );
}
