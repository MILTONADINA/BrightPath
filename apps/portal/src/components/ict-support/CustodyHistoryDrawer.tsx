/**
 * Device custody history drawer: ordered, append-only custody transitions from
 * `GET /it-support/devices/:deviceId/custody-events?after=&limit=` (cursor
 * paged). Read only; with its own empty state ("No custody changes yet").
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import Typography from '@mui/material/Typography';
import { useIctCustodyEvents } from '@/hooks/useITSupport';
import type { IctDevice } from './ict-types';
import { shortRef, useIctDateFormatter } from './ict-format';
import { IctLoadMore, IctQueryState } from './IctViewStates';
import { ICT_TARGET_SX } from './IctViewStates.helpers';

export function CustodyHistoryDrawer({ device, onClose }: { device: IctDevice | null; onClose: () => void }) {
  const query = useIctCustodyEvents(device?.id ?? null);
  const fmt = useIctDateFormatter();
  return (
    <Drawer anchor="right" open={!!device} onClose={onClose}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 440 }, p: 3 }, 'aria-labelledby': 'ict-custody-title' } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
        <Typography id="ict-custody-title" component="h2" variant="h6">
          Custody history{device ? ` for ${device.asset_tag}` : ''}
        </Typography>
        <Button onClick={onClose} sx={ICT_TARGET_SX} aria-label="Close custody history">Close</Button>
      </Box>
      {device && (
        <IctQueryState query={query} label="custody history" isEmpty={query.rows.length === 0}
          emptyTitle="No custody changes yet" emptyMessage="Each change of custodian is kept here in order.">
          <List aria-label="Custody changes, oldest first" disablePadding>
            {query.rows.map((ev) => (
              <ListItem key={ev.id} sx={{ display: 'block', border: 1, borderColor: 'divider', borderRadius: 1, mb: 1 }}>
                <Typography component="p" sx={{ fontWeight: 600 }}>Change {ev.sequence_no}: {fmt(ev.effective_at)}</Typography>
                <Typography component="p" variant="body2">
                  From: {ev.from_custodian_id ? shortRef(ev.from_custodian_id) : 'Store (nobody)'}
                </Typography>
                <Typography component="p" variant="body2">
                  To: {ev.to_custodian_id ? shortRef(ev.to_custodian_id) : 'Store (nobody)'}
                </Typography>
                <Typography component="p" variant="body2" sx={{ overflowWrap: 'anywhere' }}>Reason: {ev.reason}</Typography>
                <Typography component="p" variant="body2" sx={{ color: 'text.secondary' }}>
                  {ev.actor_id ? `Recorded by ${shortRef(ev.actor_id)}` : 'Carried over from earlier records'}
                </Typography>
              </ListItem>
            ))}
          </List>
          <IctLoadMore hasNextPage={query.hasNextPage} isFetchingNextPage={query.isFetchingNextPage}
            fetchNextPage={query.fetchNextPage} label="custody changes" />
        </IctQueryState>
      )}
    </Drawer>
  );
}
