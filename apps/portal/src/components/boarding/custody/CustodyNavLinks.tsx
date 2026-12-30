/**
 * Entry points from the boarding overview to the custody screens (feature 06).
 * Welfare is deliberately absent: it is a separate restricted route that
 * boarding dashboards never link to (BP-BOARDING-WELFARE-001).
 */
import { Link as RouterLink } from 'react-router-dom';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import { msg } from './custody-messages';

const LINKS = [
  { to: '/boarding/placements', label: 'nav.placements' },
  { to: '/boarding/occupancy', label: 'nav.occupancy' },
  { to: '/boarding/roll-call', label: 'nav.rollCall' },
  { to: '/boarding/leave', label: 'nav.leave' },
  { to: '/boarding/transitions', label: 'nav.transitions' },
  { to: '/boarding/reconciliation', label: 'nav.reconciliation' },
  // Duty assignments hold no welfare content; only a school-named approver can use them.
  { to: '/boarding/placement-assignments', label: 'nav.placementAssignments' },
  { to: '/boarding/welfare-assignments', label: 'nav.welfareAssignments' },
] as const satisfies readonly { to: string; label: Parameters<typeof msg>[0] }[];

export function CustodyNavLinks({ dormitories }: { dormitories: { id: string; name: string }[] }) {
  return (
    <Box component="nav" aria-label={msg('nav.label')}>
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
        {LINKS.map((link) => (
          <Button key={link.to} component={RouterLink} to={link.to} variant="outlined" sx={{ minHeight: 48 }}>
            {msg(link.label)}
          </Button>
        ))}
      </Stack>
      {dormitories.length > 0 ? (
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle2" component="h2" sx={{ mb: 1 }}>
            {msg('nav.dormitoryDashboards')}
          </Typography>
          <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
            {dormitories.map((dormitory) => (
              <Button
                key={dormitory.id}
                component={RouterLink}
                to={`/boarding/dormitories/${encodeURIComponent(dormitory.id)}/dashboard`}
                size="small"
                sx={{ minHeight: 48, overflowWrap: 'anywhere' }}
              >
                {dormitory.name}
              </Button>
            ))}
          </Stack>
        </Box>
      ) : null}
    </Box>
  );
}
