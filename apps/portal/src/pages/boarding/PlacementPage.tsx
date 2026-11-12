/**
 * Placement screen (US-06.2, FR-002): choose a dormitory, see room capacity,
 * submit one reviewed placement, read the placement history. Online only.
 */
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';
import { msg } from '@/components/boarding/custody/custody-messages';
import { OnlineOnlyBanner, SafeguardingNotice } from '@/components/boarding/custody/CustodyStates';
import { DormitoryPicker } from '@/components/boarding/custody/DormitoryPicker';
import { PlacementForm } from '@/components/boarding/custody/PlacementForm';
import { PlacementHistoryList } from '@/components/boarding/custody/PlacementHistoryList';
import { useOnlineStatus } from '@/components/boarding/custody/use-online-status';

export default function PlacementPage() {
  const [params, setParams] = useSearchParams();
  const dormitoryId = params.get('dormitory') ?? '';
  const online = useOnlineStatus();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, paddingInline: { xs: 1, md: 2 } }}>
      <Box>
        <Typography variant="h4" component="h1">
          {msg('placement.title')}
        </Typography>
        <Typography color="text.secondary">{msg('placement.subtitle')}</Typography>
      </Box>
      <SafeguardingNotice />
      <OnlineOnlyBanner online={online} />
      <DormitoryPicker
        value={dormitoryId}
        onChange={(id) => setParams(id ? { dormitory: id } : {}, { replace: true })}
      />
      {dormitoryId ? <PlacementForm key={dormitoryId} dormitoryId={dormitoryId} online={online} /> : null}
      <Divider />
      <PlacementHistoryList dormitoryId={dormitoryId || undefined} />
    </Box>
  );
}
