import { useQuery } from '@tanstack/react-query';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import { listExamPeriods } from '@/lib/api/tertiary-exams-schedule';
import { ErrorPanel, LoadingRows } from './ScheduleStates';

export const periodsQueryKey = ['tertiary-exams-schedule', 'periods'] as const;

/** Exam period chooser shared by the scheduling screens. */
export function PeriodSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (id: string) => void;
}) {
  const periods = useQuery({ queryKey: periodsQueryKey, queryFn: listExamPeriods });
  if (periods.isLoading) return <LoadingRows rows={1} label="Loading exam periods" />;
  if (periods.error)
    return <ErrorPanel error={periods.error} context="exam period list" onRetry={() => { void periods.refetch(); }} />;
  return (
    <FormControl size="small" sx={{ minWidth: 260 }}>
      <InputLabel id="exam-period-label">Exam period</InputLabel>
      <Select
        labelId="exam-period-label"
        label="Exam period"
        value={value}
        onChange={(e) => onChange(String(e.target.value))}
      >
        {(periods.data ?? []).map((p) => (
          <MenuItem key={p.id} value={p.id}>
            {p.name}
            {p.status ? ` (${p.status})` : ''}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
