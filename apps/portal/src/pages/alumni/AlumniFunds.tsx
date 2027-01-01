import { useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { LEDGER_MINOR_EXPONENT } from '@/lib/api/financial/finance-adjustments/money';
import { alumniErrorCode, classifyAlumniOecError, newAlumniMutationIdentity } from '@/lib/api/alumni-onboarding';
import { listFunds, saveFund, type FundAct, type RestrictedFund } from '@/lib/api/fund-allocations';
import { useAlumniOnboardingCapabilities } from './capabilities';
import AllocationHistory from './fund-allocation/AllocationHistory';
import AllocateFundEntry from './fund-allocation/AllocateFundEntry';
import { ReadFailure } from './fund-allocation/SettlementPicker';

export default function AlumniFunds() {
  const { getCurrentOrganizationId, profile } = useAuth();
  const school = getCurrentOrganizationId?.();
  const held = useAlumniOnboardingCapabilities();
  const draft = held.has('finance.fund.allocate');
  const decide = held.has('finance.fund.correct');
  if (!school || !profile?.id || !(draft || decide)) return <Alert severity="info">Funds are unavailable for this school.</Alert>;
  return <FundList key={`${profile.id}:${school}:${draft}:${decide}`} school={school} person={profile.id} draft={draft} decide={decide} />;
}

type Request = { act: FundAct; identity: ReturnType<typeof newAlumniMutationIdentity> };

function FundList({ school, person, draft, decide }: { school: string; person: string; draft: boolean; decide: boolean }) {
  const [pages, setPages] = useState<string[]>([]);
  const after = pages[pages.length - 1];
  const query = useQuery({
    queryKey: ['restricted-funds', school, person, after],
    queryFn: () => listFunds(school, after), retry: false, gcTime: 0,
  });
  const [history, setHistory] = useState<RestrictedFund | null>(null);
  const [name, setName] = useState('');
  const [purpose, setPurpose] = useState('');
  const [currency, setCurrency] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState<Request | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const disabled = busy || !!retry;

  async function send(request: Request) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await saveFund(school, request.act, request.identity);
      setRetry(null);
      if (request.act.kind === 'draft') {
        setName(''); setPurpose(''); setCurrency('');
        setNotice('Fund drafted. Another person must approve it.');
      } else setNotice(request.act.kind === 'approve' ? 'Fund approved.' : 'Fund closed.');
      await query.refetch();
    } catch (e) {
      const step = alumniErrorCode(e) === 'SECURITY.STEP_UP.REQUIRED';
      const unknown = classifyAlumniOecError(e).kind === 'indeterminate';
      setRetry(step || unknown ? request : null);
      setError(step ? 'Confirm your identity, then retry.' : unknown ? 'Outcome unknown. Retry the same request to check its status.' : 'Change refused. Refresh the list and check your access.');
      if (!step && !unknown) await query.refetch();
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const submit = (act: FundAct) => void send({ act, identity: newAlumniMutationIdentity() });
  const button = (fund: RestrictedFund, kind: 'approve' | 'close') => {
    const label = kind === 'approve' ? 'Approve' : 'Close';
    return <Button disabled={disabled} aria-label={`${label} ${fund.name}`} onClick={() => submit({ kind, fund })}>{label}</Button>;
  };
  const next = query.data?.next_cursor;
  return <Stack spacing={2}>
    <Typography variant="h4" component="h1">Funds</Typography>
    <AllocateFundEntry />
    {history && <AllocationHistory key={history.id} school={school} person={person} fund={history} close={() => setHistory(null)} />}
    {notice && <Alert role="status" severity="success">{notice}</Alert>}
    {error && <Alert severity="error" action={retry && <Button disabled={busy} onClick={() => void send(retry)}>{retry.act.kind === 'approve' ? 'Retry approval' : 'Retry request'}</Button>}>{error}</Alert>}
    {draft && <Stack component="form" spacing={2} onSubmit={event => {
      event.preventDefault();
      if (!disabled && name.trim() && purpose.trim() && currency) submit({ kind: 'draft', name: name.trim(), purpose_ref: purpose.trim(), currency });
    }}>
      <TextField required label="Fund name" value={name} disabled={disabled} onChange={e => setName(e.target.value)} slotProps={{ htmlInput: { maxLength: 120 } }} />
      <TextField required label="Purpose restriction" value={purpose} disabled={disabled} onChange={e => setPurpose(e.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} />
      <TextField required select label="Currency" value={currency} disabled={disabled} onChange={e => setCurrency(e.target.value)}>
        {Object.keys(LEDGER_MINOR_EXPONENT).sort().map(code => <MenuItem key={code} value={code}>{code}</MenuItem>)}
      </TextField>
      <Button variant="contained" type="submit" disabled={disabled || !name.trim() || !purpose.trim() || !currency}>Draft fund</Button>
    </Stack>}
    {query.isFetching || query.isPending ? <CircularProgress aria-label="Loading funds" /> : query.isError ? <ReadFailure error={query.error} onRetry={() => void query.refetch()} /> : <>
      {!query.data.data.length && <Typography>No funds on this page.</Typography>}
      {query.data.data.map(fund => <Box key={fund.id} sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}>
        <Typography component="h2" variant="h6">{fund.name}</Typography>
        <Typography>{fund.purpose_ref} · {fund.currency} · {fund.status}</Typography>
        {decide && <Button disabled={!!history} onClick={() => setHistory(fund)}>Allocation history for {fund.name}</Button>}
        {decide && fund.status === 'DRAFT' && fund.created_by && fund.created_by !== person && button(fund, 'approve')}
        {decide && (fund.status === 'DRAFT' || fund.status === 'ACTIVE') && button(fund, 'close')}
      </Box>)}
      <Stack direction="row">
        <Button disabled={disabled || !pages.length} onClick={() => setPages(pages.slice(0, -1))}>Previous</Button>
        <Button disabled={disabled || !next} onClick={() => next && setPages([...pages, next])}>Next</Button>
      </Stack>
    </>}
  </Stack>;
}
