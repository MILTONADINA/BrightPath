import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import type { SeatPlanDiff, SeatPlanItemRow } from '@/lib/api/tertiary-exams-schedule';
import { StatusChip } from './shared/ScheduleStates';
import { shortId } from './timetable-format';

function describe(item: SeatPlanItemRow): string {
  return item.kind === 'seat'
    ? `Candidate ${shortId(item.registration_id)} in seat ${item.seat_number ?? '?'}`
    : `Invigilator ${shortId(item.staff_id)}`;
}

const MAX_LINES = 50;

/** Diff of a plan against its prior version, with text labels per change. */
export function SeatPlanDiffView({ diff, priorVersion }: { diff: SeatPlanDiff | null; priorVersion: number | null }) {
  if (priorVersion === null || diff === null) {
    return (
      <Typography variant="body2" color="text.secondary">
        This is the first version for the slot; there is nothing to compare with.
      </Typography>
    );
  }
  const lines = [
    ...diff.added.map((i) => ({ tag: 'Added', tone: 'ok' as const, text: describe(i) })),
    ...diff.removed.map((i) => ({ tag: 'Removed', tone: 'blocked' as const, text: describe(i) })),
    ...diff.moved.map((m) => ({
      tag: 'Moved',
      tone: 'warning' as const,
      text: `Candidate ${shortId(m.after.registration_id)}: seat ${m.before.seat_number ?? '?'} to ${m.after.seat_number ?? '?'}`,
    })),
  ];
  return (
    <>
      <Typography variant="body2" sx={{ mb: 1 }}>
        Compared with version {priorVersion}: {diff.added.length} added, {diff.removed.length} removed,{' '}
        {diff.moved.length} moved, {diff.unchanged} unchanged.
      </Typography>
      {lines.length === 0 ? null : (
        <List dense aria-label={`Changes since version ${priorVersion}`}>
          {lines.slice(0, MAX_LINES).map((l, i) => (
            <ListItem key={i} sx={{ gap: 1 }}>
              <StatusChip label={l.tag} tone={l.tone} />
              <ListItemText primary={l.text} />
            </ListItem>
          ))}
        </List>
      )}
      {lines.length > MAX_LINES ? (
        <Typography variant="caption">
          Showing the first {MAX_LINES} of {lines.length} changes.
        </Typography>
      ) : null}
    </>
  );
}
