import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { PurchaseNomination } from './PurchaseNomination';
import { fetchGrants } from './grants-api';

export function GrantListPanel({ school, tenant, online, canRevoke, canNominate, onRevoke }: {
  school: string; tenant?: string | null; online: boolean; canRevoke: boolean; canNominate?: boolean; onRevoke: (id: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [principalId, setPrincipalId] = useState('');
  const [status, setStatus] = useState('active');
  const validPerson = !principalId || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(principalId);
  const list = useQuery({
    queryKey: ['role-grants', tenant, school, page, principalId, status],
    queryFn: () => fetchGrants({ page, limit: 25, status, ...(principalId ? { principalId } : {}) }),
    enabled: online && validPerson, retry: false,
  });
  return <Stack spacing={2}>
    <Typography variant="h6" component="h2">School access grants</Typography>
    <TextField label="Person principal ID" value={principalId} error={!validPerson}
      helperText={validPerson ? 'Filter by exact person reference, or leave blank for all people.' : 'Enter a complete person UUID.'}
      onChange={(event) => { setPrincipalId(event.target.value.trim()); setPage(1); }} />
    <TextField select label="Access status" value={status} slotProps={{ select: { native: true } }}
      onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
      <option value="active">Active</option><option value="revoked">Revoked</option><option value="all">All</option>
    </TextField>
    {list.isFetching && <Typography role="status">Loading access grants…</Typography>}
    {list.isError && <Alert severity="error">Could not load access grants. <Button onClick={() => void list.refetch()}>Retry access list</Button></Alert>}
    {validPerson && !list.isError && <Box sx={{ overflowX: 'auto' }}>
      <Table aria-label="School access grants"><TableHead><TableRow>
        {['Person', 'Role', 'School', 'Effective dates (UTC)', 'Granted by', 'Granted at (UTC)', 'Status', 'Actions'].map((label) => <TableCell key={label}>{label}</TableCell>)}
      </TableRow></TableHead><TableBody>{list.data?.data.map((grant) => <TableRow key={grant.id}>
        <TableCell>{grant.principal_display_name ?? grant.principal_id}</TableCell>
        <TableCell>{grant.role.replace(/_/g, ' ')}</TableCell><TableCell>{grant.school_id}</TableCell>
        <TableCell>{grant.effective_from} → {grant.effective_to ?? 'No end date'}</TableCell>
        <TableCell>{grant.granted_by.display_name ?? grant.granted_by.id}</TableCell><TableCell>{grant.granted_at}</TableCell>
        <TableCell>{grant.state}</TableCell><TableCell>{grant.state !== 'REVOKED' && canRevoke &&
          <Button disabled={!online || list.isFetching} onClick={() => onRevoke(grant.id)}>Revoke access</Button>}
          {online && canNominate && grant.state === 'ACTIVE' && grant.role === 'finance_approver' && grant.school_id === school &&
            <PurchaseNomination school={school} person={grant.principal_id} name={grant.principal_display_name ?? 'Finance approver'} />}
        </TableCell>
      </TableRow>)}</TableBody></Table>
      {list.data?.data.length === 0 && <Typography>No access grants match these filters.</Typography>}
    </Box>}
    <Stack direction="row" spacing={1}>
      <Button disabled={page === 1 || list.isFetching} onClick={() => setPage(page - 1)}>Previous access page</Button>
      <Typography>Page {page}</Typography>
      <Button disabled={!validPerson || !list.data?.meta.hasMore || list.isFetching} onClick={() => setPage(page + 1)}>Next access page</Button>
    </Stack>
  </Stack>;
}
