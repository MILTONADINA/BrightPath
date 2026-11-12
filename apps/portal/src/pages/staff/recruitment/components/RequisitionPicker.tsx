import { useQuery } from '@tanstack/react-query';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { listRequisitions } from '@/lib/api/recruitment';
import { RecruitmentErrorAlert } from './RecruitmentStatus';

interface Props {
  value: string | null;
  onChange: (id: string) => void;
}

/** Chooses one published requisition (first page of at most 100; the list is bounded). */
export function RequisitionPicker({ value, onChange }: Props) {
  const list = useQuery({
    queryKey: ['recruitment', 'requisitions', 'published'],
    queryFn: () => listRequisitions({ status: 'published', limit: 100 }),
  });
  if (list.error) return <RecruitmentErrorAlert error={list.error} onRetry={() => { void list.refetch(); }} />;
  const rows = list.data?.data ?? [];
  return (
    <TextField
      select
      label="Requisition"
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
      disabled={list.isLoading}
      helperText={list.data?.has_more ? 'Showing the first 100 published requisitions.' : undefined}
      sx={{ minWidth: 280 }}
    >
      {rows.length === 0 && <MenuItem value="" disabled>No published requisitions</MenuItem>}
      {rows.map((row) => (
        <MenuItem key={row.id} value={row.id}>
          {row.purpose ?? 'Untitled'} (v{row.version_no})
        </MenuItem>
      ))}
    </TextField>
  );
}
