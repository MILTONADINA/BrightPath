import { useRef, useState } from 'react';
import { Alert, Button, CircularProgress, Divider, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { activation, families, history, refused, revocation, send, statusOf, type Activation, type Change } from './catalogue';

const native = { select: { native: true }, inputLabel: { shrink: true } };
const reasonProps = { htmlInput: { maxLength: 500 } };

function Activate({ school, rows, submit }: { school: string; rows: Activation[]; submit: (change: Change) => void }) {
  const [family, setFamily] = useState('');
  const [version, setVersion] = useState('');
  const [reason, setReason] = useState('');
  const available = families.filter(id => !rows.some(row => row.live && row.family === id));
  const used = new Set(rows.filter(row => row.family === family).map(row => row.profile_version));
  const versions = [...new Set(rows.map(row => row.profile_version))].filter(id => !used.has(id));
  useUnsavedInputGuard(!!(reason || version), JSON.stringify([family, version, reason]));
  if (!available.length) return <Typography>Revoke a family before activating another version.</Typography>;
  return <Stack spacing={2}>
    <Typography component="h2" variant="h6">Activate a family</Typography>
    <Typography>Activation starts immediately. It does not approve individual research work.</Typography>
    <TextField id="research-family" label="Family" select slotProps={native} value={family}
      onChange={event => { setFamily(event.target.value); setVersion(''); }}>
      <option value="">Choose a family</option>
      {available.map(id => <option key={id} value={id}>{id}</option>)}
    </TextField>
    {versions.length ? <TextField id="research-version" label="Profile version" select slotProps={native}
      disabled={!family} value={version} onChange={event => setVersion(event.target.value)}>
      <option value="">Choose a version</option>
      {versions.map(id => <option key={id} value={id}>{id}</option>)}
    </TextField> : <TextField label="Profile version" value={version} disabled={!family}
      slotProps={{ htmlInput: { maxLength: 100 } }} onChange={event => setVersion(event.target.value)}
      helperText="No unused version is listed. Enter the school's exact profile version." />}
    <TextField label="Activation reason" value={reason} slotProps={reasonProps} onChange={event => setReason(event.target.value)} />
    <Button variant="contained" disabled={!family || !version.trim() || used.has(version.trim()) || !reason.trim()}
      onClick={() => submit(activation(school, family, version, reason))}>Activate</Button>
  </Stack>;
}

function LiveFamily({ row, school, submit }: { row: Activation; school: string; submit: (change: Change) => void }) {
  const [reason, setReason] = useState('');
  useUnsavedInputGuard(!!reason, reason);
  return <Stack spacing={1} role="group" aria-label={row.family}>
    <Typography>{row.family} · {row.profile_version}</Typography>
    <TextField label="Revocation reason" value={reason} slotProps={reasonProps} onChange={event => setReason(event.target.value)} />
    <Button color="error" disabled={!reason.trim()} onClick={() => submit(revocation(school, row.id, reason))}>Revoke</Button>
  </Stack>;
}

function Catalogue({ school, scope }: { school: string; scope: string }) {
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState<Change>();
  const saving = useRef(false);
  const query = useQuery({
    queryKey: ['research-catalogue', scope], queryFn: ({ signal }) => history(school, signal),
    retry: false, gcTime: 0, refetchOnWindowFocus: false, refetchOnMount: 'always',
  });
  useUnsavedInputGuard(!!pending, pending?.body.intent_id ?? '');
  async function submit(change: Change) {
    if (saving.current) return;
    saving.current = true;
    setPending(change);
    setNotice('');
    try {
      await send(change);
      setNotice('Catalogue updated.');
    } catch (error) {
      const status = statusOf(error);
      if (status === 403) setNotice(refused);
      else if (status === 400) setNotice('Check the version and reason and try again.');
      else if (status === 409) setNotice('The change conflicts with the catalogue. Check the latest history.');
      else {
        setNotice('The outcome is unknown. Retry the same request.');
        saving.current = false;
        return;
      }
    }
    setPage(0);
    await query.refetch();
    saving.current = false;
    setPending(undefined);
  }
  if (pending) return notice ? <Alert severity="warning" action={<Button onClick={() => submit(pending)}>Retry</Button>}>{notice}</Alert>
    : <CircularProgress aria-label="Saving catalogue" />;
  if (query.isFetching) return <CircularProgress aria-label="Loading catalogue" />;
  if (query.isError || !query.data) return <Alert severity="error" action={<Button onClick={() => query.refetch()}>Retry</Button>}>
    {statusOf(query.error) === 403 ? refused : 'Could not load the complete catalogue.'}
  </Alert>;
  const rows = query.data.flat();
  const live = rows.filter(row => row.live);
  const index = Math.min(page, query.data.length - 1);
  return <Stack spacing={3} divider={<Divider />}>
    {notice && <Alert severity={notice === 'Catalogue updated.' ? 'success' : 'warning'}>{notice}</Alert>}
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">Live families</Typography>
      {!live.length && <Typography>No live families.</Typography>}
      {live.map(row => <LiveFamily key={row.id} row={row} school={school} submit={submit} />)}
    </Stack>
    <Activate school={school} rows={rows} submit={submit} />
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">Activation history</Typography>
      {!rows.length && <Typography>No activations yet.</Typography>}
      {query.data[index].map(row => <Stack key={row.id}>
        <Typography>{row.family} · {row.profile_version} · {row.live ? 'Live' : 'Ended'}</Typography>
        <Typography>{new Date(row.activated_at).toLocaleString()}</Typography>
        <Typography>{row.reason}</Typography>
        {row.revoked_at && <Typography>Revoked {new Date(row.revoked_at).toLocaleString()} · {row.revoke_reason}</Typography>}
      </Stack>)}
      <Stack direction="row" alignItems="center">
        <Button disabled={!index} onClick={() => setPage(index - 1)}>Newer</Button>
        <Typography aria-live="polite">Page {index + 1} of {query.data.length}</Typography>
        <Button disabled={index + 1 >= query.data.length} onClick={() => setPage(index + 1)}>Older</Button>
      </Stack>
    </Stack>
  </Stack>;
}

export default function ResearchCatalogue() {
  const { profile } = useAuth();
  const { organizationId, personId, ownGrants } = useActingSchool();
  const scope = JSON.stringify([profile?.tenant_id, organizationId, personId]);
  return <Stack spacing={3} sx={{ maxWidth: 720, mx: 'auto', p: 2 }}>
    <Typography component="h1" variant="h4">Research catalogue</Typography>
    {ownGrants.isFetching ? <CircularProgress aria-label="Checking school" /> :
      organizationId && personId && profile?.tenant_id && !ownGrants.isError ?
        <Catalogue key={scope} scope={scope} school={organizationId} /> :
        <Alert severity="warning">Select one school to open its catalogue.</Alert>}
  </Stack>;
}
