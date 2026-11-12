/**
 * One row per roster learner with the policy's enabled statuses. Every learner
 * starts UNMARKED and is marked deliberately; there is no default and no
 * "mark all" control (FR-012; BP-ATTENDANCE-BULK-001 is disabled in V1).
 */
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import type { PolicyStatus, RosterStatus } from '@/lib/api/attendance-configured';

const LABELS: Record<PolicyStatus, string> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  EXCUSED: 'Excused',
};

interface RosterMarkListProps {
  learners: string[];
  marks: Record<string, RosterStatus>;
  enabledStatuses: PolicyStatus[];
  learnerLabel?: (learnerId: string, index: number) => string;
  disabled: boolean;
  onMark: (learnerId: string, status: PolicyStatus) => void;
}

const defaultLabel = (learnerId: string, index: number) =>
  `Learner ${index + 1} (${learnerId.slice(0, 8)})`;

export function RosterMarkList({
  learners,
  marks,
  enabledStatuses,
  learnerLabel = defaultLabel,
  disabled,
  onMark,
}: RosterMarkListProps) {
  if (learners.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ py: 2 }}>
        No learners are on this session&apos;s roster.
      </Typography>
    );
  }
  return (
    <List aria-label="Session roster" disablePadding>
      {learners.map((learnerId, index) => {
        const mark = marks[learnerId] ?? 'UNMARKED';
        const label = learnerLabel(learnerId, index);
        return (
          <ListItem
            key={learnerId}
            divider
            sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'space-between' }}
            data-testid={`roster-row-${learnerId}`}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography>{label}</Typography>
              {mark === 'UNMARKED' && <Chip size="small" label="Unmarked" variant="outlined" />}
            </Box>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={mark === 'UNMARKED' ? null : mark}
              aria-label={`Mark ${label}`}
              disabled={disabled}
              onChange={(_event, value: PolicyStatus | null) => {
                // Clicking the selected button again would clear it; a mark is
                // only ever replaced by another deliberate mark.
                if (value) onMark(learnerId, value);
              }}
            >
              {enabledStatuses.map((status) => (
                <ToggleButton key={status} value={status} aria-label={`${LABELS[status]} for ${label}`}>
                  {LABELS[status]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </ListItem>
        );
      })}
    </List>
  );
}
