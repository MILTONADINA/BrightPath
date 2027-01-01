/** One picker over a keyset list; further pages load on request. */
import { useInfiniteQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { ReadFailure } from '@/components/tertiary/request-feedback';
import type { KeysetPage, MappingChoice } from '@/lib/api/tertiary-offering-section-mappings';

interface Props<T> {
  label: string;
  queryKey: readonly string[];
  load: (cursor: string | null) => Promise<KeysetPage<T>>;
  value: string;
  onChange: (value: string, item?: T) => void;
  /** Adds a "None" choice and does not require one. */
  optional?: boolean;
}

export function ChoiceSelect<T extends MappingChoice>(props: Props<T>) {
  const { label, queryKey, load, value, onChange, optional } = props;
  const choices = useInfiniteQuery({
    queryKey,
    queryFn: ({ pageParam }) => load(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });

  if (choices.isError) return <ReadFailure error={choices.error} onRetry={() => void choices.refetch()} />;
  if (choices.isPending) return <Typography role="status">{`Loading ${label.toLowerCase()}`}</Typography>;
  const items = choices.data.pages.flatMap((each) => each.items);

  return (
    <Box sx={{ display: 'grid', gap: 1 }}>
      <TextField select required={!optional} label={label} value={value} onChange={(e) =>
          onChange(e.target.value, items.find((item) => item.id === e.target.value))
        }
      >
        {optional && <MenuItem value="">None</MenuItem>}
        {items.map((item) => (
          <MenuItem key={item.id} value={item.id}>{item.label}</MenuItem>
        ))}
      </TextField>
      {items.length === 0 && <Typography>{`No ${label.toLowerCase()} to choose yet.`}</Typography>}
      {choices.hasNextPage && (
        <Button onClick={() => void choices.fetchNextPage()} sx={{ minHeight: 48, justifySelf: 'start' }}>
          {`Load more ${label.toLowerCase()}`}
        </Button>
      )}
    </Box>
  );
}
