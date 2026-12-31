import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { fetchGrants } from './grants-api';

export function GrantListPanel({ school, tenant, online, canRevoke, onRevoke }: {
  school: string; tenant?: string | null; online: boolean; canRevoke: boolean; onRevoke: (id: string) => void;
}) {
  const [page, setPage] = useState(1);
  // The person is picked from a row of this list, never typed or pasted.
  const [person, setPerson] = useState<{ id: string; name: string } | null>(null);
  const [status, setStatus] = useState('active');
  const principalId = person?.id;
  const list = useQuery({
    queryKey: ['role-grants', tenant, school, page, principalId, status],
    queryFn: () => fetchGrants({ page, limit: 25, status, ...(principalId ? { principalId } : {}) }),
    enabled: online, retry: false,
  });
  return <Stack spacing={2}>
    <Typography variant="h6" component="h2">School access grants</Typography>
    {person && <Stack direction="row" spacing={1} alignItems="center">
      <Typography>Showing access of {person.name}.</Typography>
      <Button sx={{ minHeight: 48 }} onClick={() => { setPerson(null); setPage(1); }}>Show everyone</Button>
    </Stack>}
    <TextField select label="Access status" value={status} slotProps={{ select: { native: true } }}
      onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
      <option value="active">Active</option><option value="revoked">Revoked</option><option value="all">All</option>
    </TextField>
    {list.isFetching && <Typography role="status">Loading access grants…</Typography>}
    {list.isError && <Alert severity="error">Could not load access grants. <Button onClick={() => void list.refetch()}>Retry access list</Button></Alert>}
    {!list.isError && <Box sx={{ overflowX: 'auto' }}>
      <Table aria-label="School access grants"><TableHead><TableRow>
        {['Person', 'Role', 'School', 'Effective dates (UTC)', 'Granted by', 'Granted at (UTC)', 'Status', 'Actions'].map((label) => <TableCell key={label}>{label}</TableCell>)}
      </TableRow></TableHead><TableBody>{list.data?.data.map((grant) => <TableRow key={grant.id}>
        <TableCell>{grant.principal_display_name ?? grant.principal_id}
          {!person && <Button sx={{ display: 'block', minHeight: 48 }}
            aria-label={`Show only ${grant.principal_display_name ?? grant.principal_id}`}
            onClick={() => { setPerson({ id: grant.principal_id, name: grant.principal_display_name ?? grant.principal_id }); setPage(1); }}>
            Show only this person
          </Button>}
        </TableCell>
        <TableCell>{grant.role.replace(/_/g, ' ')}</TableCell><TableCell>{grant.school_id}</TableCell>
        <TableCell>{grant.effective_from} → {grant.effective_to ?? 'No end date'}</TableCell>
        <TableCell>{grant.granted_by.display_name ?? grant.granted_by.id}</TableCell><TableCell>{grant.granted_at}</TableCell>
        <TableCell>{grant.state}</TableCell><TableCell>{grant.state !== 'REVOKED' && canRevoke &&
          <Button disabled={!online || list.isFetching} onClick={() => onRevoke(grant.id)}>Revoke access</Button>}</TableCell>
      </TableRow>)}</TableBody></Table>
      {list.data?.data.length === 0 && <Typography>No access grants match these filters.</Typography>}
    </Box>}
    <Stack direction="row" spacing={1}>
      <Button disabled={page === 1 || list.isFetching} onClick={() => setPage(page - 1)}>Previous access page</Button>
      <Typography>Page {page}</Typography>
      <Button disabled={!list.data?.meta.hasMore || list.isFetching} onClick={() => setPage(page + 1)}>Next access page</Button>
    </Stack>
  </Stack>;
}
