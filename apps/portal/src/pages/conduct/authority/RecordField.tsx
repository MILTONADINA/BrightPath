/** One conduct record a grant may be limited to, chosen from the school's own. */
import { useInfiniteQuery } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { fetchGrantRecords } from '@/lib/api/disciplinary/conduct-authority';
import { AuthorityReadError } from './AuthorityFrame';
import { COPY } from './authority-copy';

export function RecordField({
  schoolId,
  value,
  onChange,
}: {
  schoolId: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const query = useInfiniteQuery({
    queryKey: ['conduct-grant-records', schoolId],
    queryFn: ({ pageParam }) => fetchGrantRecords(schoolId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  if (query.isError && !query.data) {
    return <AuthorityReadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const rows = query.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <>
      <TextField
        select
        label="Records covered"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
      >
        <MenuItem value="">Every record of this school</MenuItem>
        {rows.map((row) => (
          <MenuItem key={row.id} value={row.id}>
            Only {row.label}
          </MenuItem>
        ))}
      </TextField>
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} sx={{ minBlockSize: 48 }}>
          {COPY.more}
        </Button>
      )}
    </>
  );
}
