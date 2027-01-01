import { useEffect, useRef, useState } from 'react';
import { Alert, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { ConductLoading, ConductQueryError } from './ConductStates';

const path = '/disciplinary/conduct/record-reviews';
const purposes = ['allegation', 'witness', 'protected_evidence', 'safeguarding', 'appeal', 'outcome'];
type Mode = 'purpose' | 'safety' | 'mine';
type Row = {
  id: string;
  label: string;
  version?: number;
  can_decide?: boolean;
  principal_id?: string;
  behavior_incident_id?: string;
  measure_id?: string;
  act?: string;
  partition?: string;
  expires_at?: string;
};
type Page = {
  data: Row[];
  nextCursor: string | null;
  authority_grant_id?: string;
  expected_authority_version?: number;
  policy_version_id?: string;
};
type Context = { school: string; mode: Mode };

function usePage({ school, mode }: Context, view: string, revision: number) {
  const [cursor, setCursor] = useState<string>();
  const [state, set] = useState<{ page?: Page; error?: unknown; revision: number; cursor?: string }>();
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    set(undefined);
    const params = { organization_id: school, family: mode === 'purpose' ? 'purpose' : 'safety', view, after: cursor };
    void backendApi.get<Page>(path, { params }).then(
      ({ data }) => { if (live) set({ page: data, revision, cursor }); },
      (error: unknown) => { if (live) set({ error, revision, cursor }); },
    );
    return () => { live = false; };
  }, [attempt, school, mode, view, cursor, revision]);
  const current = state?.revision === revision && state.cursor === cursor ? state : undefined;
  const page = current?.page;
  const status = current?.error ? <ConductQueryError error={current.error} onRetry={() => retry(attempt + 1)} />
    : !page ? <ConductLoading label="Loading school records" /> : null;
  const paging = <Stack direction="row">
    {cursor && <Button onClick={() => setCursor(undefined)}>First page</Button>}
    {page?.nextCursor && <Button onClick={() => setCursor(page.nextCursor ?? undefined)}>Next page</Button>}
  </Stack>;
  return { page, status, paging };
}

function Picker(props: Context & { view: 'people' | 'records'; label: string; onPick: (row?: Row) => void }) {
  const { page, status, paging } = usePage(props, props.view, 0);
  const [value, select] = useState<Row>();
  const rows = page?.data ?? [];
  return <Stack>
    {status}
    <TextField select label={props.label} value={value?.id ?? ''} onChange={(event) => {
      const row = rows.find((item) => item.id === event.target.value);
      select(row);
      props.onPick(row);
    }}>
      <MenuItem value="">Choose</MenuItem>
      {value && !rows.some((row) => row.id === value.id) && <MenuItem value={value.id}>{value.label}</MenuItem>}
      {rows.map((row) => <MenuItem key={row.id} value={row.id}>{row.label}</MenuItem>)}
    </TextField>
    {page && !rows.length && <Typography>No choices on this page.</Typography>}
    {paging}
  </Stack>;
}

function Workspace(props: Context) {
  const { mode, school } = props;
  const [revision, refresh] = useState(0);
  const { page, status, paging } = usePage(props, mode === 'mine' ? 'mine' : 'reviews', revision);
  const [recipient, choose] = useState<Row>();
  const [record, pick] = useState<Row>();
  const [purpose, setPurpose] = useState('');
  const [expiry, setExpiry] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const intents = useRef(new Map<string, string>());
  const disabled = busy || !page?.policy_version_id || !/^[a-z0-9_]{1,100}$/.test(reason);
  async function submit(row?: Row) {
    if (sending.current || disabled || !page) return;
    const body = {
      organization_id: school, family: mode, reason_code: reason,
      authority_grant_id: page.authority_grant_id, expected_authority_version: page.expected_authority_version,
      policy_version_id: page.policy_version_id, expected_version: row?.version ?? 0,
      act: !row ? 'draft' : row.act === 'draft' ? 'approve' : 'end', draft_id: row?.id,
      principal_id: row ? row.principal_id : recipient?.id,
      behavior_incident_id: (row ?? record)?.behavior_incident_id ?? undefined,
      measure_id: (row ?? record)?.measure_id ?? undefined,
      partition: mode === 'purpose' ? row?.partition ?? purpose : undefined,
      expires_at: mode === 'purpose' ? row?.expires_at ?? new Date(expiry).toISOString() : undefined,
    };
    const key = JSON.stringify(body);
    const intent = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, intent);
    sending.current = true;
    setBusy(true);
    try {
      await backendApi.post(path, { ...body, intent_id: intent }, { headers: { 'Idempotency-Key': intent } });
      intents.current.delete(key);
      setMessage('Saved.');
      setReason('');
    } catch {
      setMessage('Not confirmed. Check the latest records before retrying.');
    } finally {
      sending.current = false;
      setBusy(false);
      refresh((value) => value + 1);
    }
  }
  return <Stack spacing={2}>
    {status}
    {message && <Alert severity="info">{message}</Alert>}
    {mode !== 'mine' && <>
      {page && !page.policy_version_id && <Alert severity="warning">A published school conduct policy is required.</Alert>}
      <Picker {...props} view="people" label="Responsible person" onPick={choose} />
      <Picker {...props} view="records" label={mode === 'purpose' ? 'Learner and record' : 'Learner and measure'} onPick={pick} />
      {mode === 'purpose' && <>
        <TextField select label="Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
          {purposes.map((p) => <MenuItem key={p} value={p}>{p.replaceAll('_', ' ')}</MenuItem>)}
        </TextField>
        <TextField type="datetime-local" label="Expires (local time)" slotProps={{ inputLabel: { shrink: true } }} value={expiry} onChange={(e) => setExpiry(e.target.value)} />
      </>}
      <TextField label="Reason code for this action" helperText="Lowercase letters, numbers and underscores only" value={reason} onChange={(e) => setReason(e.target.value)} />
      <Button disabled={disabled || !record || !recipient || (mode === 'purpose' && (!purpose || !expiry))} onClick={() => void submit()}>Save draft</Button>
    </>}
    {page && !page.data.length && <Typography role="status">No records on this page.</Typography>}
    {page?.data.map((row) => <Paper variant="outlined" key={row.id} sx={{ p: 2 }}>
      <Typography>{row.label}</Typography>
      {row.expires_at && <Typography>Expires {new Date(row.expires_at).toLocaleString()}</Typography>}
      {row.act && <Typography>{row.act === 'draft' ? 'Awaiting independent approval' : 'Active'}</Typography>}
      {row.can_decide && <Button disabled={disabled} onClick={() => void submit(row)}>{row.act === 'draft' ? 'Approve' : 'End now'}</Button>}
    </Paper>)}
    {paging}
  </Stack>;
}

export default function ConductReviews() {
  const { getCurrentOrganizationId, user } = useAuth();
  const school = getCurrentOrganizationId();
  const [mode, setMode] = useState<Mode>();
  if (!school || !user) return null;
  return <Stack spacing={2}>
    <Stack component="nav" aria-label="Conduct" direction="row" flexWrap="wrap">
      <Button onClick={() => setMode('purpose')}>Purpose grants</Button>
      <Button onClick={() => setMode('safety')}>Safety assignments</Button>
      <Button onClick={() => setMode('mine')}>My safety measures</Button>
    </Stack>
    {mode && <Workspace key={`${user.id}:${school}:${mode}`} school={school} mode={mode} />}
  </Stack>;
}
