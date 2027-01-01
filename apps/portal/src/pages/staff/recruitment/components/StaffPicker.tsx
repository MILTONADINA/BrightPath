/** Picks staff of one school by name; 100 a page, "Load more" for the rest. */
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { listStaffCandidates } from '@/lib/api/recruitment';
import { RecruitmentErrorAlert } from './RecruitmentStatus';

interface Props {
  organizationId: string;
  label: string;
  value: string[];
  onChange: (ids: string[]) => void;
}

export function StaffPicker({ organizationId, label, value, onChange }: Props) {
  const staff = useInfiniteQuery({
    queryKey: ['recruitment', 'staff-candidates', organizationId],
    queryFn: ({ pageParam }) => listStaffCandidates({ organization_id: organizationId, limit: 100, after: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.next_after ?? undefined,
  });
  if (staff.error) return <RecruitmentErrorAlert error={staff.error} onRetry={() => { void staff.refetch(); }} />;
  const people = staff.data?.pages.flatMap((page) => page.data) ?? [];
  const names = new Map(people.map((person) => [person.id, person.name]));
  const options = [...people, ...value.filter((id) => !names.has(id)).map((id) => ({ id, name: 'Not in the loaded list' }))];
  return (
    <Box>
      <TextField
        select
        fullWidth
        label={label}
        value={value}
        onChange={(event) => {
          const next = event.target.value as unknown as string[];
          onChange(next);
        }}
        slotProps={{ select: { multiple: true } }}
      >
        {options.map((person) => <MenuItem key={person.id} value={person.id}>{person.name}</MenuItem>)}
      </TextField>
      {staff.hasNextPage && (
        <Button size="small" onClick={() => { void staff.fetchNextPage(); }}>Load more staff</Button>
      )}
    </Box>
  );
}
