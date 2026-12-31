import { useEffect, useState } from 'react';
import { Alert, Button, Checkbox, CircularProgress, FormControlLabel, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/backend-api';

const root = '/tertiary/exam-accommodations';
const adjustments = { extra_time: 'Extra time', accessible_room: 'Accessible room', scribe: 'Scribe' };
type Choice = { id: string; label: string; canDraft: boolean; canApprove: boolean };
type Detail = { request_id?: string; reason?: string; own: boolean; approved: boolean };

// Never put the private detail in navigation, query caches or persistent state.
export default function ExamAccommodations() {
  const { user, profile } = useAuth();
  return user ? <Picker key={`${user.id}:${profile?.tenant_id}`} /> : null;
}

function Picker() {
  const [rows, setRows] = useState<Choice[]>();
  const [error, setError] = useState(false);
  const [page, setPage] = useState({ after: '' });
  const [choice, setChoice] = useState<Choice>();
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let live = true;
    const url = page.after ? `${root}?after=${encodeURIComponent(page.after)}` : root;
    void backendApi.get<{ data: Choice[] }>(url).then(({ data }) => {
      if (live) setRows(data.data);
    }).catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [page]);

  function load(after = '') {
    setRows(undefined);
    setChoice(undefined);
    setError(false);
    setPage({ after });
  }

  return <Stack component="main" spacing={2} sx={{ maxWidth: 720, mx: 'auto', p: 3 }}>
    <Typography component="h1" variant="h4">Exam accommodations</Typography>
    {notice && <Alert severity="success">{notice}</Alert>}
    {error ? <Alert severity="error" action={<Button onClick={() => load()}>Retry</Button>}>
      Cannot load registrations. Check your connection, second factor and school permission.
    </Alert> : !rows ? <CircularProgress aria-label="Loading registrations" /> : choice ?
      <Review row={choice} close={(message) => { setNotice(message); load(page.after); }} /> : <>
      <Typography>{rows.length ? 'Choose an approved exam registration.' : 'No more eligible registrations.'}</Typography>
      {rows.map(row => <Button variant="outlined" key={row.id} onClick={() => { setChoice(row); setNotice(''); }}>{row.label}</Button>)}
      {rows.length === 100 && <Button onClick={() => load(rows[rows.length - 1].id)}>Next registrations</Button>}
      {page.after && <Button onClick={() => load()}>First registrations</Button>}
    </>}
  </Stack>;
}

function Review({ row, close }: { row: Choice; close: (message: string) => void }) {
  const url = `${root}/${encodeURIComponent(row.id)}`;
  const [detail, setDetail] = useState<Detail>();
  const [reason, setReason] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [intent] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    void backendApi.get<Detail>(url).then(({ data }) => { if (live) setDetail(data); })
      .catch(() => { if (live) setError(true); });
    return () => { live = false; };
  }, [url]);

  async function save(approve: boolean) {
    if (busy || !detail) return;
    setBusy(true);
    try {
      if (approve) {
        await backendApi.post(`${url}/approve`, { request_id: detail.request_id, operational_adjustments: selected });
        close('Adjustments approved.');
      } else {
        await backendApi.post(`${url}/draft`, { reason: reason.trim(), intent_id: intent });
        close('Draft submitted. A different named approver must review it.');
      }
    } catch {
      setDetail(undefined);
      setReason('');
      setError(true);
      setBusy(false);
    }
  }

  return <Stack spacing={2}>
    <Typography component="h2" variant="h6">{row.label}</Typography>
    {error ? <Alert severity="error">Request unavailable or not confirmed. Check your permission and reopen the registration before retrying.</Alert>
      : !detail ? <CircularProgress aria-label="Loading request" /> : <>
      {detail.request_id ? <>
        <Typography>Private reason</Typography>
        <Typography sx={{ overflowWrap: 'anywhere' }}>{detail.reason}</Typography>
        {detail.approved ? <Alert severity="success">Approved</Alert> : detail.own ?
          <Alert severity="info">Invite a different named approver to review this request.</Alert> : row.canApprove && <>
            <Typography>Operational adjustments</Typography>
            {Object.entries(adjustments).map(([value, label]) => <FormControlLabel key={value} label={label}
              control={<Checkbox disabled={busy} checked={selected.includes(value)} onChange={(_, checked) =>
                setSelected(items => checked ? [...items, value] : items.filter(item => item !== value))} />} />)}
            <Button variant="contained" disabled={busy || !selected.length} onClick={() => void save(true)}>Approve adjustments</Button>
          </>}
      </> : <Alert severity="info">No request yet.</Alert>}
      {row.canDraft && <>
        {detail.request_id && <Typography>A new draft replaces the request for review, not the approved adjustments.</Typography>}
        <TextField label="Private reason" autoComplete="off" multiline minRows={3} disabled={busy} value={reason}
          slotProps={{ htmlInput: { maxLength: 500, spellCheck: false } }} onChange={event => setReason(event.target.value)} />
        <Button disabled={busy || !reason.trim()} onClick={() => void save(false)}>Submit draft</Button>
      </>}
    </>}
    <Button disabled={busy} onClick={() => close('')}>Back to registrations</Button>
  </Stack>;
}
