/** FR-020: staff of one school chosen by name; no identifier is typed. */
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { listStaffOptions, type StaffOption } from '@/lib/api/recruitment';
import { RecruitmentErrorAlert } from './RecruitmentStatus';

interface Props {
  label: string;
  organizationId: string | null;
  selected: string[];
  onChange: (ids: string[]) => void;
}

const optionText = (s: StaffOption) => [s.name, s.designation, s.department].filter(Boolean).join(', ');

export function StaffPicker({ label, organizationId, selected, onChange }: Props) {
  const list = useQuery({
    queryKey: ['recruitment', 'staff-options', organizationId],
    queryFn: () => listStaffOptions(organizationId as string),
    enabled: organizationId !== null,
  });
  if (list.error) return <RecruitmentErrorAlert error={list.error} onRetry={() => { void list.refetch(); }} />;
  const rows = list.data?.data ?? [];
  // A stored choice outside the loaded page is kept and shown, never dropped.
  const others = selected.filter((id) => !rows.some((row) => row.user_id === id));
  return (
    <TextField
      select
      label={label}
      value={selected}
      onChange={(event) => {
        const next: unknown = event.target.value;
        if (Array.isArray(next)) onChange(next.map(String));
      }}
      SelectProps={{ multiple: true }}
      disabled={list.isLoading}
      helperText={list.data?.has_more ? 'Showing the first 100 staff of this school.' : undefined}
      fullWidth
    >
      {rows.length === 0 && others.length === 0 && (
        <MenuItem disabled value="">
          <Box component="span">No staff records at this school. Add them under staff hiring.</Box>
        </MenuItem>
      )}
      {others.map((id) => <MenuItem key={id} value={id}>Previously chosen person</MenuItem>)}
      {rows.map((row) => <MenuItem key={row.user_id} value={row.user_id}>{optionText(row)}</MenuItem>)}
    </TextField>
  );
}
