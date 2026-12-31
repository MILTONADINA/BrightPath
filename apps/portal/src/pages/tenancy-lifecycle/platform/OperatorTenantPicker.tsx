import { Alert, Autocomplete, Button, TextField } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchAllPlatformTenantRows } from '@/lib/api/platform/tenant-pages';
import { platformRefusalMessage, UUID_PATTERN } from './platform-lifecycle-shared';

export type OperatorTenant = { id: string; name: string; domain?: string | null };

export default function OperatorTenantPicker({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (tenant: OperatorTenant | null) => void;
}) {
  const directory = useQuery({
    queryKey: ['platform', 'operator-tenant-choices'],
    queryFn: async () =>
      (await fetchAllPlatformTenantRows<OperatorTenant>())
        .filter((row) => UUID_PATTERN.test(row.id) && row.name?.trim())
        .map(({ id, name, domain }) => ({ id, name, domain })),
    gcTime: 0,
    retry: false,
  });
  if (directory.isError)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void directory.refetch()}>Retry</Button>}
      >
        {platformRefusalMessage(directory.error)}
      </Alert>
    );
  if (directory.isLoading)
    return (
      <Alert severity="info" role="status">
        Loading tenants…
      </Alert>
    );
  const options = directory.data ?? [];
  if (!options.length) return <Alert severity="info">No tenants available.</Alert>;
  return (
    <Autocomplete
      options={options}
      disabled={disabled}
      getOptionKey={(row) => row.id}
      getOptionLabel={(row) => (row.domain ? `${row.name} (${row.domain})` : row.name)}
      value={options.find((row) => row.id === value) ?? null}
      onChange={(_, row) => onChange(row)}
      renderInput={(params) => <TextField {...params} label="Tenant" required />}
    />
  );
}
