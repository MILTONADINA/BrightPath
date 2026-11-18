/**
 * Roll-call roster (US-06.4, FR-004). Every learner starts "Unmarked"; the
 * house parent marks each one deliberately. Marks are text buttons (no
 * gesture-only or colour-only state) and live only in memory until submitted.
 */
import Box from '@mui/material/Box';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { RollCallStatus } from '@/lib/api/boarding/roll-calls';
import { msg } from './custody-messages';
import { RollCallStatusChip } from './CustodyStatusChips';

export interface RosterLine {
  learnerId: string;
  label: string;
  status: RollCallStatus;
}

export function RollCallRoster({
  lines,
  disabled,
  onMark,
}: {
  lines: RosterLine[];
  disabled: boolean;
  onMark: (learnerId: string, status: RollCallStatus) => void;
}) {
  return (
    <List aria-label={msg('rollCall.title')} disablePadding>
      {lines.map((line) => (
        <ListItem
          key={line.learnerId}
          divider
          data-testid={`roster-${line.learnerId}`}
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', paddingInline: 0 }}
        >
          <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
            <Typography sx={{ overflowWrap: 'anywhere' }} id={`roster-label-${line.learnerId}`}>
              {line.label}
            </Typography>
            <RollCallStatusChip status={line.status} />
          </Box>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={line.status}
            disabled={disabled}
            aria-labelledby={`roster-label-${line.learnerId}`}
            onChange={(_event, value: RollCallStatus | null) => {
              if (value) onMark(line.learnerId, value);
            }}
          >
            <ToggleButton value="PRESENT_OBSERVED" sx={{ minHeight: 48 }}>
              {msg('rollCall.markPresent')}
            </ToggleButton>
            <ToggleButton value="NOT_SEEN" sx={{ minHeight: 48 }}>
              {msg('rollCall.markNotSeen')}
            </ToggleButton>
            <ToggleButton value="UNMARKED" sx={{ minHeight: 48 }}>
              {msg('rollCall.markUnmarked')}
            </ToggleButton>
          </ToggleButtonGroup>
        </ListItem>
      ))}
    </List>
  );
}
