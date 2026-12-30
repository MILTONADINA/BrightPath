/**
 * Feature 36 first-school ruling 3: the people the platform-grant issue would
 * accept (GET /access/role-grants/platform/candidates), chosen instead of typed.
 * A failed read is never shown as "nobody" (INV-TRUTH-001).
 */
import { useInfiniteQuery } from '@tanstack/react-query';
import { Alert, Box, Button, MenuItem, Skeleton, TextField } from '@mui/material';
import { isReleaseDisabledError } from '@/lib/api/step-up-signal';
import { listPlatformOperatorCandidates } from './platform-grants-api';

interface Props {
  value: string;
  disabled: boolean;
  onChoose: (id: string) => void;
}

export default function EligibleRecipientField({ value, disabled, onChoose }: Props) {
  const query = useInfiniteQuery({
    queryKey: ['platform', 'operator-candidates'],
    queryFn: ({ pageParam }) => listPlatformOperatorCandidates(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor,
    retry: false,
  });
  if (query.isPending) return <Skeleton variant="rounded" height={56} aria-label="Loading eligible people" />;
  if (query.isError && isReleaseDisabledError(query.error)) {
    return <Alert severity="info">This is not available in your school&apos;s release.</Alert>;
  }
  const people = query.data?.pages.flatMap((page) => page.items) ?? [];
  const retry = () => void (query.data ? query.fetchNextPage() : query.refetch());
  return (
    <>
      {query.isError && (
        <Alert severity="error" action={<Button color="inherit" onClick={retry} sx={{ minHeight: 48 }}>Retry</Button>}>
          Could not load. Try again.
        </Alert>
      )}
      {!query.isError && people.length === 0 && <Alert severity="info">No eligible person was found.</Alert>}
      {people.length > 0 && (
        <TextField select label="Eligible person" disabled={disabled}
          value={people.some((p) => p.id === value) ? value : ''}
          onChange={(event) => onChoose(event.target.value)}>
          {people.map((p) => (
            <MenuItem key={p.id} value={p.id} sx={{ minHeight: 48 }}>
              {`${p.display_name ?? 'Name not recorded'} (${p.id})`}
            </MenuItem>
          ))}
        </TextField>
      )}
      {query.hasNextPage && !query.isError && (
        <Box>
          <Button disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()} sx={{ minHeight: 48 }}>
            Load more people
          </Button>
        </Box>
      )}
    </>
  );
}
