import { useEffect, useRef, useState } from 'react';
import { SignInMfaStep } from '@/components/auth-ceremonies/mfa/SignInMfaStep';
import {
  Alert, Button, Dialog,
  FormControlLabel, Radio, RadioGroup, Stack, TextField, Typography,
} from '@mui/material';
import { backendApi } from '@/lib/api/backendApi';

const path = '/lms/measurement-evidence';
interface Choice {
  runId: string;
  journey: string;
  device: string;
  network: string;
  artifactHash: string;
}
interface Page { items: Choice[]; nextAfter: string | null }
interface Intent { runId: string; reason: string; intentId: string }

function needsFactor(cause: unknown) {
  const response = (cause as { response?: { status?: number; data?: {
    code?: string; error?: { code?: string };
  } } } | null)?.response;
  return response?.status === 403 &&
    (response.data?.error?.code ?? response.data?.code) === 'SECURITY.STEP_UP.REQUIRED';
}

function refusal(error: unknown) {
  if (!error || typeof error !== 'object' || !('response' in error)) return;
  const response = error.response;
  if (!response || typeof response !== 'object' || !('status' in response)) return;
  switch (response.status) {
    case 401: return 'Sign in again to review measurements.';
    case 403: return 'A release assignment and a named approver grant for measurement review are required. Ask your school for access.';
    case 400: case 404: return 'This request is no longer valid. Reload the retained runs.';
    case 409: return 'The run may have changed or you may be its preparer. Reload and ask a different reviewer to record it.';
  }
}

export default function MeasurementReview() {
  const [page, setPage] = useState<Page>();
  const [after, setAfter] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selected, select] = useState('');
  const [reason, setReason] = useState('');
  const [intent, setIntent] = useState<Intent>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState<number>();
  const busy = useRef(false);
  const [challenge, setChallenge] = useState<'read' | 'write'>();
  const retriedRead = useRef(false);

  useEffect(() => {
    let current = true;
    const url = after ? `${path}?after=${encodeURIComponent(after)}` : path;
    void backendApi.get<Page>(url).then(({ data }) => {
      if (!current) return;
      if (!Array.isArray(data?.items) || data.items.length > 25 ||
          !(data.nextAfter === null || typeof data.nextAfter === 'string') ||
          !data.items.every(row => row && [row.runId, row.journey, row.device, row.network, row.artifactHash]
            .every(value => typeof value === 'string' && value.length > 0))) throw new Error();
      setPage(data);
    }).catch((cause: unknown) => {
      if (current && needsFactor(cause) && !retriedRead.current) {
        setChallenge('read');
        return;
      }
      if (current) setError(refusal(cause) ?? 'Could not load retained measurements.');
    });
    return () => { current = false; };
  }, [after, attempt]);

  function load(cursor = '') {
    retriedRead.current = false;
    setPage(undefined);
    setError('');
    select('');
    setReason('');
    setAfter(cursor);
    setAttempt(value => value + 1);
  }

  async function save(retry = false) {
    if (busy.current || (!retry && challenge) || !selected || !reason.trim()) return;
    const request = intent ?? { runId: selected, reason: reason.trim(), intentId: crypto.randomUUID() };
    busy.current = true;
    setIntent(request);
    setSaving(true);
    setError('');
    try {
      const { data } = await backendApi.post<{version: number; id: string}>(path, request,
        { headers: { 'Idempotency-Key': request.intentId } });
      if (!Number.isSafeInteger(data?.version) || data.version < 1 || !data.id) throw new Error();
      setVersion(data.version);
      setIntent(undefined);
    } catch (cause) {
      if (!retry && needsFactor(cause)) {
        setChallenge('write');
        return;
      }
      const message = refusal(cause);
      if (message) {
        setIntent(undefined);
        setPage(undefined);
      }
      setError(message ?? 'Outcome unknown. Retry this request before closing.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <Stack spacing={2} sx={{ maxWidth: 720, mx: 'auto', p: 2 }}>
      <Typography component="h1" variant="h5">Measurement evidence</Typography>
      <Dialog open={!!challenge} aria-label="Verify your session">
        {challenge && <SignInMfaStep onCancel={() => {
          setChallenge(undefined);
          setError('Verification cancelled. Verify your session to continue.');
        }} onElevated={() => {
          setChallenge(undefined);
          if (challenge === 'write') void save(true);
          else {
            retriedRead.current = true;
            setAttempt(value => value + 1);
          }
        }} />}
      </Dialog>
          <Typography>Recording a run does not activate a journey. Verification requires device, network, bytes, latency, memory, battery and accessibility evidence.</Typography>
          {error && <Alert severity="error">{error}</Alert>}
          {version ? <Typography role="status">Recorded version {version}.</Typography> : !page ? (
            error ? <Button onClick={() => load()}>Reload runs</Button> : <Typography role="status">Loading runs…</Typography>
          ) : <>
            {!page.items.length && <Typography role="status">No retained runs available.</Typography>}
            <RadioGroup aria-label="Retained runs" value={selected} onChange={event => select(event.target.value)}>
              {page.items.map(row => <FormControlLabel key={row.runId} disabled={!!intent}
                value={row.runId} control={<Radio />} sx={{ overflowWrap: 'anywhere' }}
                label={`${row.journey} · ${row.device} · ${row.network} · ${row.artifactHash}`} />)}
            </RadioGroup>
            {!intent && after && <Button onClick={() => load()}>First page</Button>}
            {!intent && page.nextAfter && <Button onClick={() => load(page.nextAfter ?? '')}>Next page</Button>}
            {selected && <>
              <TextField label="Reason" required multiline value={reason} disabled={!!intent}
                slotProps={{ htmlInput: { maxLength: 500 } }} onChange={event => setReason(event.target.value)} />
              <Button variant="contained" disabled={saving || !reason.trim()} onClick={() => void save()}>
                {saving ? 'Recording…' : intent ? 'Retry same request' : 'Record evidence'}
              </Button>
            </>}
          </>}
    </Stack>
  );
}
