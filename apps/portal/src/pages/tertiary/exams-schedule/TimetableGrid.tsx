/**
 * Component-aware, keyboard-navigable timetable grid (US-87.4).
 * Arrow keys move between cells (roving tabindex); Space or Enter on a row's
 * first cell toggles its selection for the publish preview.
 */
import { useRef, useState, type KeyboardEvent } from 'react';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import {
  describeVenue,
  hasBlockingConflict,
  type ExamComponentRow,
  type ExamVenueRow,
  type SlotConflict,
  type TimetableSlotRow,
} from '@/lib/api/tertiary-exams-schedule';
import { StatusChip } from './shared/ScheduleStates';
import { formatSlotInterval, shortId } from './timetable-format';

const COLUMNS = ['Select', 'When (school time)', 'Course offering', 'Component', 'Venue', 'Venue evidence', 'State', 'Checks'];

interface Props {
  slots: TimetableSlotRow[];
  components: ExamComponentRow[];
  venues: ExamVenueRow[];
  conflicts: SlotConflict[];
  selected: Set<string>;
  onToggle: (slotId: string) => void;
}

export function TimetableGrid({ slots, components, venues, conflicts, selected, onToggle }: Props) {
  const [focus, setFocus] = useState<[number, number]>([0, 0]);
  const cells = useRef(new Map<string, HTMLTableCellElement>());
  const componentById = new Map(components.map((c) => [c.id, c]));
  const venueById = new Map(venues.map((v) => [v.id, v]));

  const move = (row: number, col: number) => {
    const r = Math.max(0, Math.min(slots.length - 1, row));
    const c = Math.max(0, Math.min(COLUMNS.length - 1, col));
    setFocus([r, c]);
    cells.current.get(`${r}:${c}`)?.focus();
  };

  const onKeyDown = (e: KeyboardEvent, row: number, col: number, slot: TimetableSlotRow) => {
    const keys: Record<string, () => void> = {
      ArrowDown: () => move(row + 1, col),
      ArrowUp: () => move(row - 1, col),
      ArrowRight: () => move(row, col + 1),
      ArrowLeft: () => move(row, col - 1),
      Home: () => move(row, 0),
      End: () => move(row, COLUMNS.length - 1),
    };
    if (keys[e.key]) {
      e.preventDefault();
      keys[e.key]();
    } else if ((e.key === ' ' || e.key === 'Enter') && col === 0 && !slot.published_at) {
      e.preventDefault();
      onToggle(slot.id);
    }
  };

  return (
    <Box sx={{ overflowX: 'auto' }}>
      <Table size="small" role="grid" aria-label="Exam timetable" aria-rowcount={slots.length + 1}>
        <TableHead>
          <TableRow role="row">
            {COLUMNS.map((c) => (
              <TableCell key={c} role="columnheader" scope="col">
                {c}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {slots.map((slot, r) => {
            const component = slot.component_id ? componentById.get(slot.component_id) : undefined;
            const venue = slot.exam_venue_id ? venueById.get(slot.exam_venue_id) : undefined;
            const venueState = venue ? describeVenue(venue) : null;
            const slotConflicts = conflicts.filter((c) => c.slotId === slot.id);
            const blocking = hasBlockingConflict(slot.id, conflicts);
            const values = [
              null,
              formatSlotInterval(slot),
              shortId(slot.course_offering_id),
              component ? `${component.name} (${component.component_key})` : 'No component',
              venue ? venue.venue_name : slot.exam_venue_id ? 'Unavailable venue' : 'No venue',
              null,
              null,
              null,
            ];
            return (
              <TableRow key={slot.id} role="row" aria-selected={selected.has(slot.id)} hover>
                {values.map((value, c) => (
                  <TableCell
                    key={c}
                    role="gridcell"
                    tabIndex={focus[0] === r && focus[1] === c ? 0 : -1}
                    ref={(el: HTMLTableCellElement | null) => {
                      if (el) cells.current.set(`${r}:${c}`, el);
                    }}
                    onKeyDown={(e) => onKeyDown(e, r, c, slot)}
                    onFocus={() => setFocus([r, c])}
                    sx={{ '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' } }}
                  >
                    {c === 0 ? (
                      <Checkbox
                        size="small"
                        tabIndex={-1}
                        checked={selected.has(slot.id)}
                        disabled={Boolean(slot.published_at)}
                        onChange={() => onToggle(slot.id)}
                        inputProps={{ 'aria-label': `Select slot ${formatSlotInterval(slot)} for publication` }}
                      />
                    ) : c === 5 ? (
                      venueState === null ? (
                        <StatusChip label="No venue" tone="blocked" />
                      ) : !venueState.evidenceReadable ? (
                        <StatusChip label="Checked at publish" tone="unknown" />
                      ) : venueState.schedulable ? (
                        <StatusChip label="Current" tone="ok" />
                      ) : (
                        <StatusChip label="Unschedulable" tone="blocked" />
                      )
                    ) : c === 6 ? (
                      slot.published_at ? (
                        <StatusChip label="Published" tone="ok" />
                      ) : (
                        <StatusChip label="Draft" tone="pending" />
                      )
                    ) : c === 7 ? (
                      slotConflicts.length === 0 ? (
                        <StatusChip label="No issues found" tone="ok" />
                      ) : (
                        <StatusChip
                          label={`${slotConflicts.length} issue${slotConflicts.length > 1 ? 's' : ''}${blocking ? ' (blocking)' : ''}`}
                          tone={blocking ? 'blocked' : 'warning'}
                        />
                      )
                    ) : (
                      value
                    )}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </Box>
  );
}
