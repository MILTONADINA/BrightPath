import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

interface Choices {
  items: { id: string; name: string }[];
  next_cursor: string | null;
}

interface ChoiceFieldProps {
  label: string;
  /** Distinguishes whose list this is; a change of owner remounts the field. */
  queryKey: readonly string[];
  load: (cursor?: string) => Promise<Choices>;
  value: string;
  onChange: (id: string) => void;
}

/** One name picked from a paged list; nothing is typed. */
export function ChoiceField({ label, queryKey, load, value, onChange }: ChoiceFieldProps) {
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  const list = useQuery({
    queryKey: [...queryKey, cursor ?? ''],
    queryFn: () => load(cursor),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const items = list.data?.items ?? [];
  const next = list.data?.next_cursor;
  const move = (to: string[]) => {
    onChange('');
    setCursors(to);
  };

  if (list.isError) return <Alert severity="error">{label} list is not available.</Alert>;
  return (
    <Stack spacing={1}>
      <TextField
        select
        fullWidth
        label={label}
        value={items.some((item) => item.id === value) ? value : ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={!list.data}
        helperText={list.data && !items.length ? 'Nothing on this page.' : undefined}
      >
        {items.map((item) => (
          <MenuItem key={item.id} value={item.id}>
            {item.name}
          </MenuItem>
        ))}
      </TextField>
      {(cursor || next) && (
        <Stack direction="row" justifyContent="space-between">
          <Button disabled={!cursor} onClick={() => move(cursors.slice(0, -1))} aria-label={`Previous ${label} page`}>
            Previous
          </Button>
          <Button disabled={!next} onClick={() => next && move([...cursors, next])} aria-label={`Next ${label} page`}>
            Next
          </Button>
        </Stack>
      )}
    </Stack>
  );
}
