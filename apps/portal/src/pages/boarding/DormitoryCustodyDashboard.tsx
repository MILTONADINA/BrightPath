/**
 * Dormitory custody dashboard (US-06.1, FR-001, FR-013).
 *
 * Counts and statuses only, from GET /boarding/dormitories/{id}/dashboard via
 * an allow-list projection. No learner name, welfare, conduct, clinical or
 * contact field is read or rendered, and this screen never links to welfare.
 * The physical-procedure notice is visible in every state.
 */
import { Link as RouterLink, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useCustodyDashboard } from '@/hooks/useBoarding/use-custody-dashboard';
import type { CustodyDashboard } from '@/lib/api/boarding/custody-dashboard';
import { msg, type CustodyMessageId } from '@/components/boarding/custody/custody-messages';
import {
  CustodyEmpty,
  CustodyLoading,
  CustodyReadFailure,
  SafeguardingNotice,
} from '@/components/boarding/custody/CustodyStates';
import { PhysicalStateChip } from '@/components/boarding/custody/CustodyStatusChips';

const COUNT_ROWS: { key: keyof CustodyDashboard['counts']; label: CustodyMessageId }[] = [
  { key: 'capacity', label: 'dashboard.count.capacity' },
  { key: 'rooms', label: 'dashboard.count.rooms' },
  { key: 'placements', label: 'dashboard.count.placements' },
  { key: 'pending_leave_requests', label: 'dashboard.count.pendingLeave' },
  { key: 'leave_not_returned', label: 'dashboard.count.leaveNotReturned' },
  { key: 'overdue_not_arrived', label: 'dashboard.overdueNotArrived' },
];

function CountTile({ label, value }: { label: string; value: number | null }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography component="dt" variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="dd" variant="h5" sx={{ m: 0, fontWeight: 600 }}>
        {value === null ? msg('physical.NOT_RECORDED') : value}
      </Typography>
    </Paper>
  );
}

function DashboardBody({ dashboard }: { dashboard: CustodyDashboard }) {
  const physical = dashboard.physical_state_counts;
  const dormQuery = `?dormitory=${encodeURIComponent(dashboard.dormitory_id)}`;
  return (
    <Stack spacing={3}>
      {dashboard.name ? (
        <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere' }}>
          {dashboard.name}
        </Typography>
      ) : null}
      {dashboard.counts.placements === 0 ? <CustodyEmpty text={msg('dashboard.empty')} /> : null}
      <Box
        component="dl"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
          gap: 2,
          m: 0,
        }}
      >
        {COUNT_ROWS.map((row) => (
          <CountTile key={row.key} label={msg(row.label)} value={dashboard.counts[row.key]} />
        ))}
      </Box>
      <Box component="section" aria-labelledby="custody-physical-heading">
        <Typography id="custody-physical-heading" variant="subtitle1" component="h3" sx={{ mb: 1 }}>
          {msg('dashboard.physicalHeading')}
        </Typography>
        <Stack component="ul" direction="row" spacing={2} useFlexGap flexWrap="wrap" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {(['NOT_RECORDED', 'PRESENT', 'ABSENT'] as const).map((state) => (
            <Box component="li" key={state} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PhysicalStateChip state={state} />
              <Typography data-testid={`physical-count-${state}`}>{physical[state]}</Typography>
            </Box>
          ))}
        </Stack>
      </Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} component="nav" aria-label="Dormitory actions">
        <Button component={RouterLink} to={`/boarding/occupancy${dormQuery}`} variant="outlined" sx={{ minHeight: 48 }}>
          {msg('dashboard.link.occupancy')}
        </Button>
        <Button component={RouterLink} to={`/boarding/roll-call${dormQuery}`} variant="outlined" sx={{ minHeight: 48 }}>
          {msg('dashboard.link.rollCall')}
        </Button>
        <Button component={RouterLink} to={`/boarding/placements${dormQuery}`} variant="outlined" sx={{ minHeight: 48 }}>
          {msg('dashboard.link.placement')}
        </Button>
      </Stack>
    </Stack>
  );
}

export default function DormitoryCustodyDashboard() {
  const { id } = useParams<{ id: string }>();
  const dashboard = useCustodyDashboard(id);

  let body: JSX.Element;
  if (!id) body = <CustodyEmpty text={msg('picker.empty')} />;
  else if (dashboard.isLoading) body = <CustodyLoading />;
  else if (dashboard.error) {
    body = <CustodyReadFailure error={dashboard.error} onRetry={() => void dashboard.refetch()} />;
  } else if (!dashboard.data) body = <CustodyEmpty text={msg('dashboard.empty')} />;
  else body = <DashboardBody dashboard={dashboard.data} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, paddingInline: { xs: 1, md: 2 } }}>
      <Box>
        <Typography variant="h4" component="h1">
          {msg('dashboard.title')}
        </Typography>
        <Typography color="text.secondary">{msg('dashboard.subtitle')}</Typography>
      </Box>
      <SafeguardingNotice />
      {body}
    </Box>
  );
}
