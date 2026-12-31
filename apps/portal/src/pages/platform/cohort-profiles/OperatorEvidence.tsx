import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import { backendApi } from '@/lib/api/backend-api-client';
import { apiErrorCode } from '@/lib/api/step-up-signal';
import { EvidenceFile, type Evidence } from './EvidenceFile';
import { MeasuredBudget } from './MeasuredBudget';
import { OperatorChoices, TenantClaims, type Choice } from './OperatorChoices';
import { evidenceFailure, measuredBody } from './operator-evidence-form';

const tasks = {
  'tenant-claims': ['Tenant claims', ''],
  'check-claims': ['Check claims', 'No unsupported claims found in this block.'],
  'record-budget': ['Record budget', 'Budget recorded. This does not enable a performance claim.'],
  'submit-locale': ['Submit locale', 'Evidence submitted. A different operator must review and admit the same evidence.'],
  'admit-locale': ['Admit locale', 'Locale admitted. Release availability is unchanged.'],
  'draft-inventory': ['Draft inventory', 'Draft recorded. A different operator must review and approve this inventory.'],
  'approve-inventory': ['Approve inventory', 'Signal inventory approved.'],
} as const;
type Task = keyof typeof tasks;
type Submission = { path: string; body: Record<string, unknown> };

function submission(task: Task, form: FormData, profile: string, file: Evidence | null): Submission | null {
  switch (task) {
    case 'tenant-claims': return null;
    case 'check-claims': return { path: '/profile/claims/check', body: {
      profile_key: profile, blocks: [{ surface: form.get('surface'), text: form.get('text') }],
    } };
    case 'record-budget': {
      const body = measuredBody(form, profile);
      return body && { path: '/profile/budgets', body: { ...body, intent_id: crypto.randomUUID() } };
    }
    case 'submit-locale': case 'admit-locale': {
      if (!file?.locale) return null;
      const action = task === 'submit-locale' ? 'evidence-submissions' : 'admission';
      return { path: `/profile/locales/${encodeURIComponent(file.locale)}/${action}`,
        body: { ...file.body, intent_id: crypto.randomUUID() } };
    }
    case 'draft-inventory': case 'approve-inventory':
      return file && { path: task === 'draft-inventory' ? '/ops/signal-inventory-drafts' : '/ops/signal-inventories',
        body: { ...file.body, intent_id: crypto.randomUUID() } };
  }
}

function ClaimBlock() {
  return <>
    <Alert severity="info">The check uses the latest cells for this profile, not a historical manifest version.</Alert>
    <TextField select name="surface" label="Surface" defaultValue="marketing">
      {['marketing', 'pricing', 'privacy', 'terms', 'in_product'].map(value =>
        <MenuItem key={value} value={value}>{value.replace('_', ' ')}</MenuItem>)}
    </TextField>
    <TextField label="Public text" name="text" required multiline minRows={4} slotProps={{ htmlInput: { maxLength: 20000 } }} />
  </>;
}

function Workbench({ task }: { task: Task }) {
  const [label, success] = tasks[task];
  const [selection, setSelection] = useState<Choice>();
  const [file, setFile] = useState<Evidence | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Submission>();
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const { requestStepUp } = useStepUp();
  const active = useRef(false);
  const sending = useRef(false);
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  const read = task === 'tenant-claims';
  const needsChoice = read || task === 'check-claims' || task === 'record-budget';
  const locked = busy || Boolean(pending);

  async function send(request: Submission) {
    if (!navigator.onLine || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError('');
    let dispatched = false;
    try {
      if (!await requestStepUp('PLATFORM_TENANT_LIFECYCLE') || !active.current || !navigator.onLine) {
        setError('Confirmation cancelled or unavailable. Nothing was sent.');
        return;
      }
      dispatched = true;
      await backendApi.post(request.path, request.body);
      setPending(undefined);
      setDone(true);
    } catch (reason) {
      if (dispatched && !apiErrorCode(reason)) {
        setPending(request);
        setError('Result unknown. Retry only this unchanged request.');
      } else setError(evidenceFailure(reason));
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (locked || done) return;
    const request = submission(task, new FormData(event.currentTarget), selection?.value ?? '', file);
    if (request) void send(request);
    else setError('Check the measurement window or select a complete evidence file.');
  }
  return <Paper variant="outlined" sx={{ maxWidth: 820, mx: 'auto', p: { xs: 2, sm: 3 } }}>
    <Stack spacing={2}>
      <Typography component="h1" variant="h5">{label}</Typography>
      {selection && <Stack spacing={1}>
        <Typography sx={{ overflowWrap: 'anywhere' }}>{selection.title}</Typography>
        <Button disabled={locked} onClick={() => { setSelection(undefined); setError(''); setDone(false); }}>Change selection</Button>
      </Stack>}
      {needsChoice && !selection ? <OperatorChoices schools={read} pick={setSelection} />
        : read && selection?.noProfile ? <Alert severity="info">This school has no release profile yet.</Alert>
        : read && selection ? <TenantClaims tenant={selection.value} />
        : done ? <Alert severity="success">{success}</Alert>
        : <Box component="form" onSubmit={submit}>
          <Stack component="fieldset" disabled={locked} spacing={2} sx={{ p: 0, m: 0, border: 0, minWidth: 0 }}>
            {task === 'check-claims' ? <ClaimBlock /> : task === 'record-budget' ? <MeasuredBudget />
              : <EvidenceFile locale={task.endsWith('locale')} onChange={setFile} />}
            <Button variant="contained" type="submit" disabled={locked || (!needsChoice && !file)} sx={{ minHeight: 48 }}>{label}</Button>
          </Stack>
        </Box>}
      {busy && <Typography role="status">Waiting for confirmation…</Typography>}
      {error && <Alert severity="error">{error}</Alert>}
      {pending && <Button disabled={busy} onClick={() => void send(pending)}>Retry unchanged</Button>}
    </Stack>
  </Paper>;
}

export default function OperatorEvidence() {
  const { pathname } = useLocation();
  const online = useOnlineStatus();
  const projection = useCapabilityProjection();
  const path = pathname.replace(/\/$/, '');
  const task = (Object.keys(tasks) as Task[]).find(name => path === `/platform-admin/${name}`);
  if (!online) return <Alert severity="warning">Connect to the internet to review evidence. Nothing is queued.</Alert>;
  if (!task) return <Alert severity="warning">Operation unavailable.</Alert>;
  if (projection.status === 'loading') return <Typography role="status">Checking your access…</Typography>;
  if (projection.status !== 'ready' || !projection.admitted.has(NAV_OPERATION_BINDINGS[path])) {
    return <Alert severity="warning">This screen is not available to your account. It needs a verified operator roster entry and a live grant for this action.</Alert>;
  }
  return <Workbench key={task} task={task} />;
}
