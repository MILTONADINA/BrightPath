/** A picker over server pages; a failed read is never shown as an empty list. */
import { useInfiniteQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { fetchAssignmentOptions, type AssignmentArea } from '@/lib/api/duty-assignments';

export function PagedSelect({
  label,
  area,
  schoolId,
  kind,
  employmentId,
  value,
  onChange,
}: {
  label: string;
  area: AssignmentArea;
  schoolId: string;
  kind: string;
  employmentId?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const query = useInfiniteQuery({
    // The school is part of the key: no page of another school is ever shown.
    queryKey: ['duty-assignments', 'options', area, schoolId, kind, employmentId ?? ''],
    queryFn: ({ pageParam }) =>
      fetchAssignmentOptions(area, schoolId, {
        kind,
        ...(employmentId ? { employment_id: employmentId } : {}),
        after: pageParam,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });
  const options = query.data?.pages.flatMap((page) => page.rows) ?? [];
  if (query.isError) {
    return (
      <Alert severity="error" role="alert" action={
        <Button onClick={() => void query.refetch()} sx={{ minHeight: 48 }}>Try again</Button>
      }>
        {label}: could not load.
      </Alert>
    );
  }
  return (
    <Box>
      <TextField
        select
        required
        fullWidth
        label={label}
        value={options.some((o) => o.value === value) ? value : ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={query.isLoading}
        helperText={query.isLoading ? 'Loading…' : options.length === 0 ? 'None to choose from.' : undefined}
      >
        {options.map((o) => (
          <MenuItem key={o.id} value={o.value} sx={{ minHeight: 48 }}>
            {o.label}
          </MenuItem>
        ))}
      </TextField>
      {query.hasNextPage ? (
        <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage} sx={{ minHeight: 48 }}>
          Show more for {label.toLowerCase()}
        </Button>
      ) : null}
    </Box>
  );
}
