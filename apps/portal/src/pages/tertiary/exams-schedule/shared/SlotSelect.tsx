import { useQuery } from '@tanstack/react-query';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import { listTimetableSlots } from '@/lib/api/tertiary-exams-schedule';
import { formatSlotInterval } from '../timetable-format';
import { ErrorPanel, LoadingRows } from './ScheduleStates';

/** Timetable slot chooser for one exam period (bounded backend read). */
export function SlotSelect({
  periodId,
  value,
  onChange,
}: {
  periodId: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const slots = useQuery({
    queryKey: ['tertiary-exams-schedule', 'timetable', periodId],
    queryFn: () => listTimetableSlots(periodId),
    enabled: Boolean(periodId),
  });
  if (!periodId) return null;
  if (slots.isLoading) return <LoadingRows rows={1} label="Loading exam slots" />;
  if (slots.error)
    return <ErrorPanel error={slots.error} context="exam slot list" onRetry={() => { void slots.refetch(); }} />;
  const rows = [...(slots.data ?? [])].sort((a, b) =>
    (a.start_instant ?? '').localeCompare(b.start_instant ?? ''),
  );
  return (
    <FormControl size="small" sx={{ minWidth: 320 }}>
      <InputLabel id="exam-slot-label">Exam slot</InputLabel>
      <Select
        labelId="exam-slot-label"
        label="Exam slot"
        value={value}
        onChange={(e) => onChange(String(e.target.value))}
      >
        {rows.map((s) => (
          <MenuItem key={s.id} value={s.id}>
            {formatSlotInterval(s)} {s.published_at ? '(published)' : '(draft)'}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
