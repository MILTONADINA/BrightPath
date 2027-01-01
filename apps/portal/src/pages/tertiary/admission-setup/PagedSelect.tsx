/** b0101: pick one record of the selected school from a paged server list. */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { ReadFailure } from '@/components/tertiary/request-feedback';
import { fetchPage, type Named } from './setup-api';

interface Props {
  path: string;
  label: string;
  organizationId: string;
  value: string;
  optionLabel: (row: Named) => string;
  onChange: (id: string) => void;
}

export function PagedSelect({ path, label, organizationId, value, optionLabel, onChange }: Props) {
  const [after, setAfter] = useState<string | null>(null);
  const list = useQuery({
    queryKey: ['tertiary-setup', path, organizationId, after],
    queryFn: () => fetchPage<Named>(path, organizationId, after),
    refetchOnWindowFocus: false,
    retry: false,
  });
  if (list.isError) return <ReadFailure error={list.error} onRetry={() => void list.refetch()} />;
  const rows = list.data?.data ?? [];
  const turn = (cursor: string | null) => {
    onChange('');
    setAfter(cursor);
  };
  return (
    <Box>
      <TextField
        select
        fullWidth
        required
        label={label}
        value={rows.some((row) => row.id === value) ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        helperText={list.data && rows.length === 0 ? 'Nothing to choose yet.' : undefined}
      >
        {rows.map((row) => (
          <MenuItem key={row.id} value={row.id}>
            {optionLabel(row)}
          </MenuItem>
        ))}
      </TextField>
      {after && <Button onClick={() => turn(null)}>First page</Button>}
      {list.data?.next_cursor && (
        <Button onClick={() => turn(list.data.next_cursor)}>Next page</Button>
      )}
    </Box>
  );
}
