/** A picker over a loaded list; a failed read is never shown as an empty list. */
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import type { Option } from '@/lib/api/duty-assignments';

export function useOptions(key: string[], load: () => Promise<Option[]>, enabled = true) {
  return useQuery({ queryKey: ['duty-assignments', ...key], queryFn: load, enabled, retry: false });
}

export function OptionSelect({
  label,
  value,
  onChange,
  query,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  query: ReturnType<typeof useOptions>;
  disabled?: boolean;
}) {
  if (query.isError) {
    return (
      <Alert
        severity="error"
        role="alert"
        action={
          <Button onClick={() => void query.refetch()} sx={{ minHeight: 48 }}>
            Try again
          </Button>
        }
      >
        {label}: Could not load. Try again.
      </Alert>
    );
  }
  const options = query.data ?? [];
  return (
    <TextField
      select
      required
      fullWidth
      label={label}
      value={options.some((o) => o.id === value) ? value : ''}
      onChange={(event) => onChange(event.target.value)}
      disabled={disabled || query.isLoading}
      helperText={query.isLoading ? 'Loading…' : query.data && options.length === 0 ? 'None to choose from.' : undefined}
    >
      {options.map((o) => (
        <MenuItem key={o.id} value={o.id} sx={{ minHeight: 48 }}>
          {o.label}
        </MenuItem>
      ))}
    </TextField>
  );
}
