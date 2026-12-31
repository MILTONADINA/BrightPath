import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { backendApi } from '@/lib/api/backend-api-client';
import { OperatorChoices, type Choice } from './OperatorChoices';
import { useSteppedUpPost } from './useSteppedUpPost';
import { evidenceFailure } from './operator-evidence-form';

const BASE = '/control/cohort-memberships';
export const MEMBERSHIP_PATH = '/platform-admin/cohort-members';
export const SIGNED_CHANGE_MISSING = 'A signed release change for this school is still missing.';

interface Draft { id: string; cohort_key: string; status: 'ACTIVE' | 'REMOVED'; reason: string }
interface SignedChange { effect_id: string; committed_at: string; signer_roles: string[] }

/** A server list; further pages are appended on request. */
function useList<T>(path: string, params: Record<string, string>, version = 0) {
  const [items, setItems] = useState<T[]>();
  const [next, setNext] = useState<string | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState('');
  const key = JSON.stringify(params);
  useEffect(() => setCursor(null), [path, key, version]);
  useEffect(() => {
    let current = true;
    setError('');
    if (!cursor) { setItems(undefined); setNext(null); }
    void backendApi.get<{ items: T[]; next_cursor?: string | null }>(path, {
      params: { ...JSON.parse(key), ...(cursor ? { cursor } : {}) },
    }).then(({ data }) => {
      if (!current) return;
      setItems(previous => cursor ? [...(previous ?? []), ...data.items] : data.items);
      setNext(data.next_cursor ?? null);
    }).catch(reason => { if (current) setError(evidenceFailure(reason)); });
    return () => { current = false; };
  }, [path, key, version, cursor]);
  const more = next ? <Button onClick={() => setCursor(next)}>Load more</Button> : null;
  return { items, error, more };
}

function DraftRow({ draft, tenant }: { draft: Draft; tenant: string }) {
  const changes = useList<SignedChange>(`${BASE}/drafts/${draft.id}/signed-changes`, { tenant_id: tenant });
  const { send, busy, error, done } = useSteppedUpPost();
  return <Paper variant="outlined" sx={{ p: 2 }}>
    <Stack spacing={1}>
      <Typography sx={{ overflowWrap: 'anywhere' }}>
        {draft.status === 'ACTIVE' ? 'Add to' : 'Remove from'} {draft.cohort_key} — {draft.reason}
      </Typography>
      {changes.error ? <Alert severity="error">{changes.error}</Alert>
        : !changes.items ? <Typography role="status">Looking for a signed change…</Typography>
        : !changes.items.length ? <Alert severity="info">{SIGNED_CHANGE_MISSING}</Alert>
        : changes.items.map(change => <Button key={change.effect_id} variant="outlined" disabled={busy || done} sx={{ minHeight: 48 }}
            onClick={() => void send(`${BASE}/drafts/${draft.id}/publication`, { tenant_id: tenant, receipt_ref: change.effect_id })}>
            Publish with the change signed {new Date(change.committed_at).toLocaleString()} by {change.signer_roles.join(', ')}
          </Button>)}
      {error && <Alert severity="error">{error}</Alert>}
      {done && <Alert severity="success">Published.</Alert>}
    </Stack>
  </Paper>;
}

function SchoolMembership({ school }: { school: Choice }) {
  const [version, setVersion] = useState(0);
  const cohorts = useList<{ cohort_key: string }>('/profile/operator-choices/cohorts', {});
  const drafts = useList<Draft>(`${BASE}/drafts`, { tenant_id: school.value }, version);
  const { send, busy, error, done } = useSteppedUpPost();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const sent = await send(`${BASE}/drafts`, {
      tenant_id: school.value, cohort_key: form.get('cohort_key'), status: form.get('status'), reason: form.get('reason'),
    });
    if (sent) setVersion(n => n + 1);
  }
  const loading = cohorts.error ? <Alert severity="error">{cohorts.error}</Alert>
    : !cohorts.items ? <Typography role="status">Loading cohorts…</Typography>
    : !cohorts.items.length ? <Alert severity="info">{SIGNED_CHANGE_MISSING}</Alert> : null;
  return <Stack spacing={2}>
    {loading ?? <Box component="form" onSubmit={event => void submit(event)}>
      <Stack spacing={2}>
        <TextField select required name="cohort_key" label="Cohort" defaultValue="">
          {cohorts.items!.map(row => <MenuItem key={row.cohort_key} value={row.cohort_key}>{row.cohort_key}</MenuItem>)}
        </TextField>
        <TextField select name="status" label="Change" defaultValue="ACTIVE">
          <MenuItem value="ACTIVE">Add the school</MenuItem>
          <MenuItem value="REMOVED">Remove the school</MenuItem>
        </TextField>
        <TextField required name="reason" label="Reason" slotProps={{ htmlInput: { maxLength: 500 } }} />
        {cohorts.more}
        <Button type="submit" variant="contained" disabled={busy} sx={{ minHeight: 48 }}>Draft change</Button>
      </Stack>
    </Box>}
    {error && <Alert severity="error">{error}</Alert>}
    {done && <Alert severity="success">Drafted. A second operator publishes it.</Alert>}
    <Typography component="h2" variant="h6">Drafts for this school</Typography>
    {drafts.error ? <Alert severity="error">{drafts.error}</Alert>
      : drafts.items?.filter((draft, index, rows) => rows.findIndex(row => row.cohort_key === draft.cohort_key) === index)
        .map(draft => <DraftRow key={draft.id} draft={draft} tenant={school.value} />)}
    {drafts.more}
  </Stack>;
}

export default function MembershipChanges() {
  const [school, setSchool] = useState<Choice>();
  const online = useOnlineStatus();
  const projection = useCapabilityProjection();
  if (!online) return <Alert severity="warning">Connect to the internet to change cohort members. Nothing is queued.</Alert>;
  if (projection.status === 'loading') return <Typography role="status">Checking your access…</Typography>;
  if (projection.status !== 'ready' || !projection.admitted.has(NAV_OPERATION_BINDINGS[MEMBERSHIP_PATH])) {
    return <Alert severity="warning">This screen is not available to your account. It needs a verified operator roster entry and a live grant for this action.</Alert>;
  }
  return <Paper variant="outlined" sx={{ maxWidth: 820, mx: 'auto', p: { xs: 2, sm: 3 } }}>
    <Stack spacing={2}>
      <Typography component="h1" variant="h5">Cohort members</Typography>
      {school ? <>
        <Typography sx={{ overflowWrap: 'anywhere' }}>{school.title}</Typography>
        <Button onClick={() => setSchool(undefined)}>Change selection</Button>
        <SchoolMembership key={school.value} school={school} />
      </> : <OperatorChoices schools tenants pick={setSchool} />}
    </Stack>
  </Paper>;
}
