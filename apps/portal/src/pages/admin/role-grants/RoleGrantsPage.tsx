import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Skeleton, Stack,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useStepUp } from '@/components/web-session/useStepUp';
import { fetchStaffPage } from '@/lib/api/staff';
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { grantAdmission } from './grant-access';
import { grantError, isDefiniteGrantRefusal, sendGrantRequest, type GrantRequest, type GrantView, type IssueBody } from './grants-api';
import type { GrantStaff } from './grant-staff';
import { ROLE_OPERATIONS } from './grant-role-options';
import { GrantIssueDialog } from './GrantIssueDialog';

export default function RoleGrantsPage() {
  const { roles, profile, getCurrentOrganizationId } = useAuth();
  const projection = useCapabilityProjection();
  const access = grantAdmission(roles, projection);
  const school = getCurrentOrganizationId();
  if (projection.status === 'loading') return <Skeleton aria-label="Loading access" />;
  if ((!access.issue && !access.revoke) || !school) {
    return <Alert severity="warning">School access management is not available for this account or school.</Alert>;
  }
  // Context changes unmount all in-memory staff, grants and retry details.
  return <GrantWorkspace key={`${profile?.id}:${profile?.tenant_id}:${school}`} school={school} access={access} />;
}

function GrantWorkspace({ school, access }: { school: string; access: { issue: boolean; revoke: boolean } }) {
  const { profile } = useAuth();
  const { requestStepUp } = useStepUp();
  const [online, setOnline] = useState(navigator.onLine);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [issueOpen, setIssueOpen] = useState(false);
  const [revokeOpen, setRevokeOpen] = useState(false);
  const [grantId, setGrantId] = useState('');
  const [reason, setReason] = useState('');
  const [facts, setFacts] = useState<GrantView[]>([]);
  const [lastRequest, setLastRequest] = useState<GrantRequest | null>(null);
  const [ambiguous, setAmbiguous] = useState(false);
  const [notice, setNotice] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);
  const admitted = useRef(access);
  admitted.current = access;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const staff = useQuery({
    queryKey: ['grant-staff', profile?.tenant_id, school, search, page],
    queryFn: async () => {
      const result = await fetchStaffPage({ search, page, limit: 25 });
      return { ...result, data: result.data as GrantStaff[] };
    },
    enabled: access.issue && online,
    retry: false,
  });
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update); window.addEventListener('offline', update);
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
  }, []);
  const mutation = useMutation({
    mutationFn: async (request: GrantRequest) => {
      if (!navigator.onLine) throw new Error('Offline');
      if (!(await requestStepUp('ROLE_GRANT'))) throw new Error('VERIFICATION_CANCELLED');
      if (!mounted.current || !admitted.current[request.kind]) throw new Error('Workspace changed');
      if (!navigator.onLine) throw new Error('Offline');
      return sendGrantRequest(request);
    },
    retry: false,
    onError: (error) => { if (!isDefiniteGrantRefusal(error)) setAmbiguous(true); },
    onSuccess: (grant, request) => {
      setFacts((previous) => [grant, ...previous.filter((item) => item.id !== grant.id)]);
      setLastRequest(null);
      setNotice(request.kind === 'issue' ? 'Access granted.' : 'Access removed. Other grants and the staff account are unchanged.');
    },
    onSettled: () => { setTimeout(() => resultRef.current?.focus(), 0); },
  });
  const busy = mutation.isPending;
  const pending = !!lastRequest;
  const submit = (request: GrantRequest) => {
    setNotice(''); setAmbiguous(false); setLastRequest(request); setIssueOpen(false); setRevokeOpen(false); mutation.mutate(request);
  };
  const issue = (body: Omit<IssueBody, 'intent_id'>) => submit({ kind: 'issue', body: { ...body, intent_id: newIntentId() } });
  const candidates = (staff.data?.data ?? []).filter((person) => person.organization_id === school && person.profile_id && person.profile_id !== profile?.id);
  const errorMessage = mutation.error instanceof Error && mutation.error.message === 'VERIFICATION_CANCELLED'
    ? 'Verification was not completed. No access change was sent.' : grantError(mutation.error);
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(grantId.trim());
  return <Box component="main" sx={{ p: { xs: 2, md: 3 }, maxWidth: 1000, mx: 'auto' }}>
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">People · School access</Typography>
      <Typography>You can grant only what you can do yourself within your delegation authority. Access changes need a connection.</Typography>
      <Alert severity="info">The server does not provide a grant list. Only results confirmed during this visit appear below. To remove existing access, enter its exact grant ID. Reloading clears these results.</Alert>
      {!online && <Alert severity="warning">Access changes need a connection. Reconnect before retrying.</Alert>}
      <Box ref={resultRef} tabIndex={-1} aria-live="polite">
        {notice && <Alert severity="success">{notice}</Alert>}
        {mutation.isError && <Alert severity="error">{errorMessage}</Alert>}
        {busy && <Typography role="status">Verifying and sending access change…</Typography>}
      </Box>
      {pending && !busy && <Stack spacing={1}>
        <Typography>Retry keeps the exact details and request reference. Do not start another request until the outcome is resolved.</Typography>
        <Button disabled={!online} onClick={() => lastRequest && mutation.mutate(lastRequest)}>Retry same request</Button>
        {!ambiguous && isDefiniteGrantRefusal(mutation.error) && <Button onClick={() => { mutation.reset(); setLastRequest(null); }}>Start a corrected request</Button>}
      </Stack>}
      {access.issue && <>
        <TextField label="Search staff" value={search} disabled={pending} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        {staff.isLoading && <Skeleton aria-label="Loading staff" />}
        {staff.isError && <Alert severity="error">Staff lookup failed. {grantError(staff.error)} <Button onClick={() => void staff.refetch()}>Retry staff lookup</Button></Alert>}
        {!staff.isLoading && !staff.isError && candidates.length === 0 && <Typography>No eligible staff found on this page. Try a search or another page.</Typography>}
        <Stack direction="row" spacing={1}>
          <Button disabled={page === 1 || pending || staff.isFetching} onClick={() => setPage(page - 1)}>Previous staff page</Button>
          <Button disabled={!staff.data || page * staff.data.meta.limit >= staff.data.meta.total || pending || staff.isFetching} onClick={() => setPage(page + 1)}>Next staff page</Button>
        </Stack>
        <Button variant="contained" disabled={!online || pending || !candidates.length || staff.isFetching || staff.isError} onClick={() => setIssueOpen(true)}>Grant access</Button>
        {issueOpen && <GrantIssueDialog open staff={candidates} schoolId={school} onClose={() => setIssueOpen(false)} onConfirm={issue} />}
      </>}
      {access.revoke && <Box component="form" onSubmit={(e) => { e.preventDefault(); setRevokeOpen(true); }}>
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">Remove one grant</Typography>
          <TextField label="Grant ID" value={grantId} required disabled={pending} onChange={(e) => setGrantId(e.target.value)} />
          <TextField label="Reason (optional)" value={reason} disabled={pending} onChange={(e) => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
          <Button type="submit" disabled={!online || pending || !validId}>Review revocation</Button>
        </Stack>
      </Box>}
      <Dialog open={revokeOpen} onClose={() => setRevokeOpen(false)} aria-labelledby="revoke-title">
        <DialogTitle id="revoke-title">Remove this access?</DialogTitle>
        <DialogContent><Typography>Grant {grantId.trim()} will stop authorizing access at the next protected boundary. This does not delete the staff member or their other grants. The server checks your authority and the grant’s school.</Typography>
          <Typography>Reason: {reason || 'No reason provided'}. Password and TOTP verification is required.</Typography></DialogContent>
        <DialogActions><Button autoFocus onClick={() => setRevokeOpen(false)}>Cancel</Button>
          <Button color="error" onClick={() => submit({ kind: 'revoke', id: grantId.trim(), body: { intent_id: newIntentId(), ...(reason ? { reason } : {}) } })}>Confirm revocation</Button></DialogActions>
      </Dialog>
      <Typography variant="h6" component="h2">Confirmed results during this visit</Typography>
      {!facts.length ? <Typography>No access changes confirmed during this visit.</Typography> : <Box sx={{ overflowX: 'auto' }}>
        <Table aria-label="Confirmed grant results"><TableHead><TableRow>
          {['Grant ID', 'Staff principal', 'Role, operations and school', 'Effective window (UTC)', 'Granted by', 'State'].map((label) => <TableCell key={label}>{label}</TableCell>)}
        </TableRow></TableHead><TableBody>{facts.map((grant) => <TableRow key={grant.id}>
          <TableCell>{grant.id}</TableCell><TableCell>{grant.principal_id}</TableCell>
          <TableCell>{grant.role.replace(/_/g, ' ')} · {grant.organization_id}<Typography variant="body2">{ROLE_OPERATIONS[grant.role]?.join(', ') ?? 'Operations unavailable'}</Typography></TableCell>
          <TableCell>{grant.effective_from} → {grant.effective_to ?? 'No end date'}</TableCell>
          <TableCell>{grant.granted_by}</TableCell><TableCell>{grant.state}</TableCell>
        </TableRow>)}</TableBody></Table>
      </Box>}
    </Stack>
  </Box>;
}
