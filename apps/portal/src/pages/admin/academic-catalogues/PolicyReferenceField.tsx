import { Button, MenuItem, Stack, TextField } from '@mui/material';
import type { PolicyReferences } from './usePolicyReferences';

interface Shared {
  label: string;
  references: PolicyReferences;
  optional?: boolean;
}
type Props = Shared &
  (
    | { multiple?: false; value: string; onChange: (value: string) => void }
    | { multiple: true; value: string[]; onChange: (value: string[]) => void }
  );

/** Chooses among the school's stored references of one kind; nothing is typed. */
export function PolicyReferenceField(props: Props) {
  const { label, optional } = props;
  const { query, rows } = props.references;
  const none = query.isSuccess && rows.length === 0;
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
      <TextField
        select
        fullWidth
        label={optional ? `${label} (optional)` : label}
        value={props.value}
        disabled={!query.isSuccess || none}
        helperText={none ? 'None stored yet. Add one under New reference.' : undefined}
        slotProps={{ select: { multiple: props.multiple === true } }}
        onChange={(event) => {
          const chosen: unknown = event.target.value;
          if (props.multiple) props.onChange(Array.isArray(chosen) ? chosen.map(String) : []);
          else props.onChange(String(chosen));
        }}
      >
        {rows.map((row) => (
          <MenuItem key={row.code} value={row.code}>{row.title}</MenuItem>
        ))}
      </TextField>
      {query.hasNextPage && (
        <Button
          sx={{ minHeight: 48, whiteSpace: 'nowrap' }}
          aria-label={`Show older records for ${label}`}
          disabled={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          Show older
        </Button>
      )}
    </Stack>
  );
}
