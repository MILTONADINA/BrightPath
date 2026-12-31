/**
 * One field whose value is chosen from a server list (feature 31 FR-005.b). A
 * list that could not be read is said so with a retry and is never shown as
 * empty; a longer list offers its next page. Nothing can be typed.
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import { academicFailure } from '@/lib/api/academic-versions';
import type { Choice, ServerList } from './academic-choice-hooks';

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  list: ServerList & { choices: Choice[] };
  emptyText: string;
  disabled?: boolean;
}

export function ServerChoiceField({ label, value, onChange, list, emptyText, disabled }: Props) {
  const empty = list.loaded && !list.error && !list.hasMore && list.choices.length === 0;
  const notOffered = list.error !== null && academicFailure(list.error).kind === 'disabled';
  if (list.blocked) return <Alert severity="info" role="note">{list.blocked}</Alert>;
  return (
    <Stack spacing={1} sx={{ minWidth: 0, flex: 1 }}>
      <TextField
        select
        fullWidth
        label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        helperText={list.loading ? 'Loading…' : empty ? emptyText : undefined}
      >
        {list.choices.map((choice) => (
          <MenuItem key={choice.value} value={choice.value} sx={{ minHeight: 48, whiteSpace: 'normal' }}>
            {choice.label}
          </MenuItem>
        ))}
      </TextField>
      {list.error !== null && (
        <Alert
          severity="error"
          role="alert"
          action={notOffered ? undefined : (
            <Button color="inherit" aria-label={`Retry: ${label}`} onClick={list.retry} sx={{ minHeight: 48 }}>
              Retry
            </Button>
          )}
        >
          {notOffered ? 'This is not available in your school’s release.' : 'Could not load. Try again.'}
        </Alert>
      )}
      {list.hasMore && list.error === null && (
        <Button aria-label={`Show more: ${label}`} onClick={list.more} disabled={disabled || list.loading} sx={{ minHeight: 48 }}>
          Show more
        </Button>
      )}
    </Stack>
  );
}
