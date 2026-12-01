import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { fetchGrants, isRefusedGrantCursor } from './grants-api';

export function GrantListPanel({ school, tenant, online, canRevoke, onRevoke }: {
  school: string; tenant?: string | null; online: boolean; canRevoke: boolean; onRevoke: (id: string) => void;
}) {
  // Cursor stack: the first entry is the first page. Next pushes the server's meta.nextCursor unchanged.
  const [cursors, setCursors] = useState<Array<string | null>>([null]);
  const [principalId, setPrincipalId] = useState('');
  const [status, setStatus] = useState('active');
  const cursor = cursors[cursors.length - 1];
  const validPerson = !principalId || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(principalId);
  const list = useQuery({
    queryKey: ['role-grants', tenant, school, cursor, principalId, status],
    queryFn: () => fetchGrants({ cursor, limit: 25, status, ...(principalId ? { principalId } : {}) }),
    enabled: online && validPerson, retry: false,
  });
  // A refused cursor restarts at the first page and shows the list, not an error.
  const refusedCursor = list.isError && cursor !== null && isRefusedGrantCursor(list.error);
  useEffect(() => { if (refusedCursor) setCursors([null]); }, [refusedCursor]);
  const failed = list.isError && !refusedCursor;
  const nextCursor = list.data?.meta.nextCursor ?? null;
  return <Stack spacing={2}>
    <Typography variant="h6" component="h2">School access grants</Typography>
    <TextField label="Person principal ID" value={principalId} error={!validPerson}
      helperText={validPerson ? 'Filter by exact person reference, or leave blank for all people.' : 'Enter a complete person UUID.'}
      onChange={(event) => { setPrincipalId(event.target.value.trim()); setCursors([null]); }} />
    <TextField select label="Access status" value={status} slotProps={{ select: { native: true } }}
      onChange={(event) => { setStatus(event.target.value); setCursors([null]); }}>
      <option value="active">Active</option><option value="revoked">Revoked</option><option value="all">All</option>
    </TextField>
    {list.isFetching && <Typography role="status">Loading access grants…</Typography>}
    {failed && <Alert severity="error">Could not load access grants. <Button onClick={() => void list.refetch()}>Retry access list</Button></Alert>}
    {validPerson && !failed && <Box sx={{ overflowX: 'auto' }}>
      <Table aria-label="School access grants"><TableHead><TableRow>
        {['Person', 'Role', 'School', 'Effective dates (UTC)', 'Granted by', 'Granted at (UTC)', 'Status', 'Actions'].map((label) => <TableCell key={label}>{label}</TableCell>)}
      </TableRow></TableHead><TableBody>{list.data?.data.map((grant) => <TableRow key={grant.id}>
        <TableCell>{grant.principal_display_name ?? grant.principal_id}</TableCell>
        <TableCell>{grant.role.replace(/_/g, ' ')}</TableCell><TableCell>{grant.school_id}</TableCell>
        <TableCell>{grant.effective_from} → {grant.effective_to ?? 'No end date'}</TableCell>
        <TableCell>{grant.granted_by.display_name ?? grant.granted_by.id}</TableCell><TableCell>{grant.granted_at}</TableCell>
        <TableCell>{grant.state}</TableCell><TableCell>{grant.state !== 'REVOKED' && canRevoke &&
          <Button disabled={!online || list.isFetching} onClick={() => onRevoke(grant.id)}>Revoke access</Button>}</TableCell>
      </TableRow>)}</TableBody></Table>
      {list.data?.data.length === 0 && <Typography>No access grants match these filters.</Typography>}
    </Box>}
    <Stack direction="row" spacing={1}>
      <Button disabled={cursors.length <= 1 || list.isFetching} onClick={() => setCursors((c) => c.slice(0, -1))}>Previous access page</Button>
      <Typography>Page {cursors.length}</Typography>
      <Button disabled={!validPerson || !nextCursor || list.isFetching} onClick={() => nextCursor && setCursors((c) => [...c, nextCursor])}>Next access page</Button>
    </Stack>
  </Stack>;
}
