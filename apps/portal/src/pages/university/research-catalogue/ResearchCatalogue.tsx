import { useRef, useState } from 'react';
import { Alert, Autocomplete, Button, CircularProgress, Divider, LinearProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { useUnsavedInputGuard } from '@/hooks/useUnsavedInputGuard';
import { changesOf, families, familyName, history, refused, send, statusOf, type Activation, type Change } from './catalogue';

const reasonProps = { htmlInput: { maxLength: 500 } };
interface FormProps { busy: boolean; changes: ReturnType<typeof changesOf>; submit: (change: Change) => Promise<void> }

function Activate({ busy, changes, rows, submit }: FormProps & { rows: Activation[] }) {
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
    <TextField label="Family" select disabled={busy} value={family} onChange={event => { setFamily(event.target.value); setVersion(''); }}>
      {available.map(id => <MenuItem key={id} value={id}>{familyName(id)}</MenuItem>)}
    </TextField>
    <Autocomplete freeSolo options={versions} disabled={busy || !family} inputValue={version}
      onInputChange={(_event, value) => setVersion(value)}
      renderInput={params => <TextField {...params} label="Profile version" error={used.has(version.trim())}
        helperText={used.has(version.trim()) ? 'This family has already used this version.' : 'Choose a listed version or enter a new one.'} />} />
    <TextField label="Activation reason" disabled={busy} value={reason} slotProps={reasonProps} onChange={event => setReason(event.target.value)} />
    <Button variant="contained" disabled={busy || !family || !version.trim() || version.trim().length > 100 || used.has(version.trim()) || !reason.trim()}
      onClick={() => void submit(changes.activation(family, version, reason))}>Activate</Button>
  </Stack>;
}

function LiveFamily({ busy, changes, row, submit }: FormProps & { row: Activation }) {
  const [reason, setReason] = useState('');
  useUnsavedInputGuard(!!reason, reason);
  return <Stack spacing={1} role="group" aria-label={familyName(row.family)}>
    <Typography>{familyName(row.family)} · {row.profile_version}</Typography>
    <TextField label="Revocation reason" disabled={busy} value={reason} slotProps={reasonProps} onChange={event => setReason(event.target.value)} />
    <Button color="error" disabled={busy || !reason.trim()} onClick={() => void submit(changes.revocation(row.id, reason))}>Revoke</Button>
  </Stack>;
}

const REFUSALS: Readonly<Record<number, string>> = {
  400: 'Check the version and reason and try again.',
  403: refused,
  404: 'This activation is no longer listed. Check the latest history.',
  409: 'The change conflicts with the catalogue. Check the latest history.',
};

function Catalogue({ school, scope }: { school: string; scope: string }) {
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(0);
  const [unknown, setUnknown] = useState<Change>();
  const [changes] = useState(() => changesOf(school));
  const saving = useRef(false);
  const query = useQuery({
    queryKey: ['research-catalogue', scope], queryFn: ({ signal }) => history(school, signal),
    retry: false, gcTime: 0, refetchOnWindowFocus: false, refetchOnMount: 'always',
  });
  useUnsavedInputGuard(!!unknown, unknown?.body.intent_id ?? '');
  async function submit(change: Change) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setNotice('');
    setUnknown(undefined);
    try {
      await send(change);
      setNotice('Catalogue updated.');
      setPage(0);
      await query.refetch();
      setSaved(count => count + 1); // the forms start empty again only after a save
    } catch (error) {
      const refusal = REFUSALS[statusOf(error) ?? 0];
      if (!refusal) setUnknown(change);
      setNotice(refusal ?? 'The outcome is unknown. Retry the same request.');
      if (refusal) await query.refetch();
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  if (query.isPending || (query.isError && query.isFetching)) return <CircularProgress aria-label="Loading catalogue" />;
  if (query.isError) return <Alert severity="error" action={<Button onClick={() => void query.refetch()}>Retry</Button>}>
    {statusOf(query.error) === 403 ? refused : 'Could not load the complete catalogue.'}
  </Alert>;
  const rows = query.data.flat();
  const live = rows.filter(row => row.live);
  const index = Math.min(page, query.data.length - 1);
  const form = { busy, changes, submit };
  return <Stack spacing={3} divider={<Divider />}>
    {busy && <LinearProgress aria-label="Saving catalogue" />}
    {notice && <Alert severity={notice === 'Catalogue updated.' ? 'success' : 'warning'}
      action={unknown && <Button onClick={() => void submit(unknown)}>Retry</Button>}>{notice}</Alert>}
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">Live families</Typography>
      {!live.length && <Typography>No live families.</Typography>}
      {live.map(row => <LiveFamily key={`${row.id}:${saved}`} row={row} {...form} />)}
    </Stack>
    <Activate key={saved} rows={rows} {...form} />
    <Stack spacing={2}>
      <Typography component="h2" variant="h6">Activation history</Typography>
      {!rows.length && <Typography>No activations yet.</Typography>}
      {query.data[index].map(row => <Stack key={row.id}>
        <Typography>{familyName(row.family)} · {row.profile_version} · {row.live ? 'Live' : 'Ended'}</Typography>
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
