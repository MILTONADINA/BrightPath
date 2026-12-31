/**
 * b1229 AC-7: the grant list is filtered by a person chosen from the server's
 * people list (GET /access/role-grants/candidates), never by a typed person id.
 * A list that cannot be read is never shown as empty (INV-TRUTH-001).
 */
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Button, Stack, TextField } from '@mui/material';
import { fetchGrantCandidates } from './grants-api';

export function GrantPersonFilter({
  school,
  tenant,
  online,
  value,
  onChange,
}: {
  school: string;
  tenant?: string | null;
  online: boolean;
  value: string;
  onChange: (principalId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [chosenName, setChosenName] = useState('');
  const people = useQuery({
    queryKey: ['grant-filter-people', tenant, school, search],
    queryFn: () => fetchGrantCandidates({ schoolId: school, q: search, page: 1, limit: 25 }),
    enabled: online,
    retry: false,
  });
  const listed = people.data?.data ?? [];
  const unlisted = value !== '' && !listed.some((person) => person.id === value);
  return (
    <Stack spacing={2}>
      <TextField
        label="Find a person to filter by"
        value={search}
        slotProps={{ htmlInput: { maxLength: 100 } }}
        helperText={
          people.data?.meta.hasMore
            ? 'Only the first 25 people are listed. Search by name to find others.'
            : ' '
        }
        onChange={(event) => setSearch(event.target.value)}
      />
      {people.isError && (
        <Alert severity="error">
          Could not load. Try again.{' '}
          <Button sx={{ minHeight: 48 }} onClick={() => void people.refetch()}>
            Retry people list
          </Button>
        </Alert>
      )}
      <TextField
        select
        label="Person"
        value={value}
        slotProps={{ select: { native: true }, inputLabel: { shrink: true } }}
        onChange={(event) => {
          const id = event.target.value;
          setChosenName(listed.find((person) => person.id === id)?.display_name ?? '');
          onChange(id);
        }}
      >
        <option value="">All people</option>
        {unlisted && <option value={value}>{chosenName || value}</option>}
        {listed.map((person) => (
          <option key={person.id} value={person.id}>
            {person.display_name || person.id}
          </option>
        ))}
      </TextField>
    </Stack>
  );
}
