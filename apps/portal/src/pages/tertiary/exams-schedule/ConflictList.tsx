import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import type { SlotConflict, TimetableSlotRow } from '@/lib/api/tertiary-exams-schedule';
import { StatusChip } from './shared/ScheduleStates';
import { formatSlotInterval } from './timetable-format';

const CAUSE_LABEL: Record<SlotConflict['cause'], string> = {
  missing_interval: 'Missing interval',
  invalid_interval: 'Invalid interval',
  missing_component: 'Missing component',
  unknown_component: 'Unknown component',
  component_offering_mismatch: 'Component and offering differ',
  duplicate_component: 'Duplicate component',
  missing_venue: 'Missing venue',
  unknown_venue: 'Venue unavailable',
  venue_unschedulable: 'Venue unschedulable',
  venue_evidence_unreadable: 'Evidence checked at publish',
  venue_overlap: 'Venue double-booked',
  offering_overlap: 'Course components overlap',
};

/** Conflict list with an explicit cause per entry (US-87.4). */
export function ConflictList({
  conflicts,
  slots,
}: {
  conflicts: SlotConflict[];
  slots: TimetableSlotRow[];
}) {
  const slotById = new Map(slots.map((s) => [s.id, s]));
  if (conflicts.length === 0) {
    return (
      <Typography color="text.secondary" sx={{ py: 1 }}>
        No issues found in the loaded slots. The server still revalidates every
        slot when you publish.
      </Typography>
    );
  }
  return (
    <List dense aria-label="Scheduling issues">
      {conflicts.map((c, i) => {
        const slot = slotById.get(c.slotId);
        const related = c.relatedSlotId ? slotById.get(c.relatedSlotId) : undefined;
        return (
          <ListItem key={`${c.slotId}-${c.cause}-${i}`} sx={{ gap: 1, alignItems: 'flex-start' }}>
            <StatusChip
              label={c.severity === 'blocking' ? 'Blocking' : 'Warning'}
              tone={c.severity === 'blocking' ? 'blocked' : 'warning'}
            />
            <ListItemText
              primary={`${CAUSE_LABEL[c.cause]}: ${c.message}`}
              secondary={[
                slot ? `Slot: ${formatSlotInterval(slot)}` : null,
                related ? `Conflicts with: ${formatSlotInterval(related)}` : null,
              ]
                .filter(Boolean)
                .join(' | ')}
            />
          </ListItem>
        );
      })}
    </List>
  );
}
