/**
 * Week grid of draft slots with school-local time labels and the school timezone,
 * plus the list alternative required for accessibility (feature 89 screen rules).
 */
import Box from '@mui/material/Box';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import type { TimetableDraftOptions, TimetableDraftSlotInput } from '@/hooks/useTimetableDraft';
import { DraftSlotCard } from './DraftSlotCard';
import { ISO_WEEKDAYS, numberedSlots, slotNames, weekdayLabel } from './slot-format';

export interface DraftSlotViewProps {
  slots: readonly TimetableDraftSlotInput[];
  options: TimetableDraftOptions;
  timezone: string;
  flagged: ReadonlySet<number>;
  editable: boolean;
  onRemove: (slotNo: number) => void;
}

/** Monday to Friday always; Saturday and Sunday only when a slot uses them. */
function visibleDays(slots: readonly TimetableDraftSlotInput[]) {
  return ISO_WEEKDAYS.filter((d) => d.value <= 5 || slots.some((s) => s.local_day === d.value));
}

export function DraftWeekGrid({ slots, options, timezone, flagged, editable, onRemove }: DraftSlotViewProps) {
  const days = visibleDays(slots);
  const rows = numberedSlots(slots);
  const times = [...new Set(rows.map(({ slot }) => `${slot.local_start}|${slot.local_end}`))].sort();
  return (
    <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1, maxWidth: '100%', overflowX: 'auto' }}>
      <Table size="small" aria-label={`Draft week grid, times in ${timezone}`} sx={{ minWidth: 640 }}>
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
              {`Time (${timezone})`}
            </TableCell>
            {days.map((d) => (
              <TableCell key={d.value} component="th" scope="col" sx={{ fontWeight: 600 }}>
                <abbr title={d.label} style={{ textDecoration: 'none' }}>{d.short}</abbr>
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {times.map((key) => {
            const [start, end] = key.split('|');
            return (
              <TableRow key={key}>
                <TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                  {`${start} to ${end}`}
                </TableCell>
                {days.map((d) => (
                  <TableCell key={d.value} sx={{ verticalAlign: 'top', minWidth: 120 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                      {rows
                        .filter(({ slot }) => slot.local_day === d.value && slot.local_start === start && slot.local_end === end)
                        .map(({ slot, slotNo }) => (
                          <DraftSlotCard
                            key={slotNo}
                            slot={slot}
                            slotNo={slotNo}
                            names={slotNames(slot, options)}
                            timezone={timezone}
                            flagged={flagged.has(slotNo)}
                            editable={editable}
                            onRemove={onRemove}
                          />
                        ))}
                    </Box>
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function DraftSlotList({ slots, options, timezone, flagged, editable, onRemove }: DraftSlotViewProps) {
  const rows = numberedSlots(slots);
  return (
    <Box
      component="ol"
      aria-label={`Draft slots in week order, times in ${timezone}`}
      sx={{ listStyle: 'none', p: 0, m: 0, display: 'flex', flexDirection: 'column', gap: 1 }}
    >
      {rows.map(({ slot, slotNo }) => (
        <Box component="li" key={slotNo}>
          <DraftSlotCard
            slot={slot}
            slotNo={slotNo}
            names={slotNames(slot, options)}
            timezone={timezone}
            flagged={flagged.has(slotNo)}
            showDay={weekdayLabel(slot.local_day)}
            editable={editable}
            onRemove={onRemove}
          />
        </Box>
      ))}
    </Box>
  );
}

export function EmptyDraftSlots() {
  return (
    <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
      No slots in this draft yet. Add the first slot below.
    </Typography>
  );
}
