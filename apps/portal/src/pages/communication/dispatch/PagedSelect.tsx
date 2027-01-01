/** Pick one reference from a server-paged list; nothing is typed or pasted. */
import { Alert, Button, MenuItem, Stack, TextField } from '@mui/material';
import type { useDeskList } from './useDeskList';

interface Props<T> {
  label: string;
  empty: string;
  list: ReturnType<typeof useDeskList<T>>;
  value: string;
  idOf: (item: T) => string;
  textOf: (item: T) => string;
  onChange: (id: string) => void;
}

export function PagedSelect<T>({ label, empty, list, value, idOf, textOf, onChange }: Props<T>) {
  const { query, items } = list;
  if (query.isError && !query.data) {
    return (
      <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
        {label}: the list could not be read. You may not be allowed to send at this school.
      </Alert>
    );
  }
  return (
    <Stack spacing={1}>
      <TextField
        select
        label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        helperText={query.isSuccess && items.length === 0 && !query.hasNextPage ? empty : undefined}
      >
        {items.map((item) => (
          <MenuItem key={idOf(item)} value={idOf(item)}>
            {textOf(item)}
          </MenuItem>
        ))}
      </TextField>
      {query.hasNextPage ? (
        <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          Show more: {label}
        </Button>
      ) : null}
    </Stack>
  );
}
