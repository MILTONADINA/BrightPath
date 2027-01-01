import { MenuItem, TextField, Alert, Button } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { loadProgrammes } from '@/pages/university/governance/research/policy-api';

export function ProgrammePicker({
  value,
  onChange,
}: {
  value?: string;
  onChange: (value: string) => void;
}) {
  const school = useAuth().getCurrentOrganizationId();
  const programmes = useQuery({
    queryKey: ['research-programmes', school],
    queryFn: () => loadProgrammes(school ?? ''),
    enabled: !!school,
    retry: false,
  });
  if (!school) return <Alert severity="info">Select a school first.</Alert>;
  if (programmes.isError)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void programmes.refetch()}>Retry</Button>}
      >
        Could not load academic programmes.
      </Alert>
    );
  if (!programmes.data?.length)
    return (
      <Alert severity="info">
        {programmes.isLoading
          ? 'Loading academic programmes…'
          : 'No academic programmes available.'}
      </Alert>
    );
  return (
    <TextField
      select
      required
      label="Academic programme"
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    >
      {programmes.data.map((item) => (
        <MenuItem key={item.id} value={item.id}>
          {item.name} ({item.code})
        </MenuItem>
      ))}
    </TextField>
  );
}
