import { useState } from 'react';
import { Alert, Autocomplete, Button, Stack, TextField } from '@mui/material';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { fetchPlatformTenantChoices } from '@/lib/api/platform/tenant-pages';
import { platformRefusalMessage, UUID_PATTERN } from './platform-lifecycle-shared';

export type OperatorTenant = { id: string; name: string; domain?: string | null };

const labelOf = (row: OperatorTenant) => (row.domain ? `${row.name} (${row.domain})` : row.name);

/** One page of tenants at a time; the server searches the names. */
export default function OperatorTenantPicker({
  value,
  disabled,
  onChange,
}: {
  value: OperatorTenant | null;
  disabled: boolean;
  onChange: (tenant: OperatorTenant | null) => void;
}) {
  const [draft, setDraft] = useState('');
  const [page, setPage] = useState<{ search: string; after: string | null }>({ search: '', after: null });
  const directory = useQuery({
    queryKey: ['platform', 'operator-tenant-choices', page.search, page.after],
    queryFn: () => fetchPlatformTenantChoices(page.search, page.after),
    placeholderData: keepPreviousData,
    gcTime: 0,
    retry: false,
  });
  if (directory.isError)
    return (
      <Alert severity="error" action={<Button onClick={() => void directory.refetch()}>Retry</Button>}>
        {platformRefusalMessage(directory.error)}
      </Alert>
    );
  if (!directory.data)
    return (
      <Alert severity="info" role="status">
        Loading tenants…
      </Alert>
    );
  const rows: OperatorTenant[] = directory.data.items.filter((row) => UUID_PATTERN.test(row.id) && row.name?.trim());
  const next = directory.data.next_cursor;
  // The chosen tenant stays selectable after the page changes.
  const options = value && !rows.some((row) => row.id === value.id) ? [value, ...rows] : rows;
  const busy = disabled || directory.isPlaceholderData;
  return (
    <Stack spacing={1}>
      <Stack
        direction="row"
        spacing={1}
        component="form"
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          setPage({ search: draft.trim(), after: null });
        }}
      >
        <TextField
          label="Search by name"
          value={draft}
          disabled={disabled}
          onChange={(event) => setDraft(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 100 } }}
        />
        <Button type="submit" disabled={busy}>
          Search
        </Button>
      </Stack>
      {rows.length === 0 && <Alert severity="info">No tenants found.</Alert>}
      <Autocomplete
        options={options}
        disabled={busy}
        getOptionKey={(row) => row.id}
        getOptionLabel={labelOf}
        isOptionEqualToValue={(row, chosen) => row.id === chosen.id}
        value={value}
        onChange={(_, row) => onChange(row)}
        renderInput={(params) => <TextField {...params} label="Tenant" required />}
      />
      <Stack direction="row" spacing={1}>
        {page.after && (
          <Button disabled={busy} onClick={() => setPage({ ...page, after: null })}>
            First tenants
          </Button>
        )}
        {next && (
          <Button disabled={busy} onClick={() => setPage({ ...page, after: next })}>
            More tenants
          </Button>
        )}
      </Stack>
    </Stack>
  );
}
