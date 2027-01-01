/** The person a ceremony names, chosen from the school's own staff. */
import { useInfiniteQuery } from '@tanstack/react-query';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import { fetchAuthorityCandidates } from '@/lib/api/disciplinary/conduct-authority';
import { AuthorityReadError } from './AuthorityFrame';
import { COPY } from './authority-copy';

export function CandidateField({
  schoolId,
  value,
  onChange,
}: {
  schoolId: string;
  value: string;
  onChange: (id: string) => void;
}) {
  const query = useInfiniteQuery({
    queryKey: ['conduct-authority-candidates', schoolId],
    queryFn: ({ pageParam }) => fetchAuthorityCandidates(schoolId, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
  if (query.isPending) return <Skeleton variant="rounded" height={56} />;
  if (query.isError && !query.data) {
    return <AuthorityReadError error={query.error} onRetry={() => void query.refetch()} />;
  }
  const people = query.data?.pages.flatMap((page) => page.data) ?? [];
  return (
    <>
      <TextField select required label="Person" value={value} onChange={(e) => onChange(e.target.value)}>
        {people.map((person) => (
          <MenuItem key={person.id} value={person.id}>
            {person.name}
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
