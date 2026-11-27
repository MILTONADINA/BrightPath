/**
 * Physical occupancy screen (US-06.3, FR-003, FR-013): who was observed,
 * where and when, separate from placement and leave. Online only.
 */
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { msg } from '@/components/boarding/custody/custody-messages';
import { OnlineOnlyBanner, SafeguardingNotice } from '@/components/boarding/custody/CustodyStates';
import { DormitoryPicker } from '@/components/boarding/custody/DormitoryPicker';
import { OccupancyTable } from '@/components/boarding/custody/OccupancyTable';
import { useOnlineStatus } from '@/components/boarding/custody/use-online-status';

export default function OccupancyPage() {
  const [params, setParams] = useSearchParams();
  const dormitoryId = params.get('dormitory') ?? '';
  const online = useOnlineStatus();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, paddingInline: { xs: 1, md: 2 } }}>
      <Box>
        <Typography variant="h4" component="h1">
          {msg('occupancy.title')}
        </Typography>
        <Typography color="text.secondary">{msg('occupancy.subtitle')}</Typography>
      </Box>
      <SafeguardingNotice />
      <OnlineOnlyBanner online={online} />
      <DormitoryPicker
        value={dormitoryId}
        onChange={(id) => setParams(id ? { dormitory: id } : {}, { replace: true })}
      />
      {dormitoryId ? <OccupancyTable key={dormitoryId} dormitoryId={dormitoryId} online={online} /> : null}
    </Box>
  );
}
