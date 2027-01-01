import { useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentRead, useOnlinePeriod } from '@/pages/settings/locale-policy/degradedRules';
import { localePolicyErrorKind } from '@/lib/api/locale-policy';
import { NOT_AVAILABLE_YET, variantError } from '@/pages/settings/locale-policy/schemaVariantsApi';
import VariantList from '@/pages/settings/locale-policy/VariantList';
import { profileDrafts, profilePublications, tenants } from './jurisdictionApi';
import ProfileForm, { type Editor } from './ProfileForm';

export default function JurisdictionProfilesPage() {
  const { user } = useAuth();
  return <Workspace key={user?.id} actor={user?.id} />;
}

function Workspace({ actor }: { actor?: string }) {
  const connection = useOnlinePeriod();
  const [after, setAfter] = useState<string>();
  const [tenantId, setTenantId] = useState('');
  const [editor, setEditor] = useState<Editor>();
  const [notice, setNotice] = useState('');
  const [revision, setRevision] = useState(0);
  const { query, current } = useCurrentRead(connection,
    ['jurisdiction-tenants', actor, connection.period, after], () => tenants(after), true);
  const page = current ? query.data : undefined;
  const open = (next: Editor) => { setNotice(''); setEditor(next); };

  const title = <Typography variant="h4" component="h1">Jurisdiction profiles</Typography>;

  if (localePolicyErrorKind(query.error) === 'disabled') {
    return <Stack component="main" aria-label="Jurisdiction profiles" spacing={3} sx={{ p: 3, maxWidth: 960 }}>
      {title}
      <Alert severity="info">{NOT_AVAILABLE_YET}</Alert>
    </Stack>;
  }

  return <Stack component="main" aria-label="Jurisdiction profiles" spacing={3} sx={{ p: 3, maxWidth: 960 }}>
    {title}
    <Typography>One operator drafts and another publishes. Both actions require a second factor.</Typography>
    {query.isError && <Alert severity="error">{variantError(query.error, 'Could not load the institutions.')}</Alert>}
    <TextField select label="Institution" value={tenantId} disabled={!page}
      onChange={event => { setTenantId(event.target.value); setEditor(undefined); setNotice(''); }}>
      {(page?.data ?? []).map(tenant => <MenuItem key={tenant.id} value={tenant.id}>{tenant.name}</MenuItem>)}
    </TextField>
    <Stack direction="row" spacing={1}>
      {after && <Button onClick={() => { setAfter(undefined); setTenantId(''); }}>First institutions</Button>}
      {page?.meta.nextCursor && <Button onClick={() => { setAfter(page.meta.nextCursor ?? undefined); setTenantId(''); }}>
        More institutions
      </Button>}
    </Stack>
    {notice && <Alert severity="success">{notice}</Alert>}
    {tenantId && <Stack key={`${tenantId}:${revision}`} spacing={3}>
      <Button variant="contained" onClick={() => open({ kind: 'draft' })}>New draft</Button>
      {editor && <ProfileForm tenantId={tenantId} editor={editor} close={() => setEditor(undefined)}
        saved={message => { setEditor(undefined); setNotice(message); setRevision(value => value + 1); }} />}
      <VariantList title="Draft history" scope={tenantId} empty="No drafts have been created."
        load={cursor => profileDrafts(tenantId, cursor)}>
        {row => <>
          <Typography>{row.country_code} · {row.matrix_version} · supplied by {row.supplied_by ?? 'not recorded'}</Typography>
          <Typography>Effective from {new Date(row.effective_from).toLocaleString()}</Typography>
          {row.drafted_by === actor
            ? <Alert severity="info">You drafted this profile. A different operator must publish it.</Alert>
            : row.is_newest === false
              ? <Alert severity="info">A newer draft exists. Only the newest is published.</Alert>
              : <Button onClick={() => open({ kind: 'publish', draft: row })}>Review for publication</Button>}
        </>}
      </VariantList>
      <VariantList title="Publications" scope={tenantId} empty="No profile has been published."
        load={cursor => profilePublications(tenantId, cursor)}>
        {row => <>
          <Typography>Decision: {row.decision_ref}</Typography>
          <Typography>Effective from {new Date(row.effective_from).toLocaleString()}</Typography>
          <Button onClick={() => open({ kind: 'draft', base: row })}>Draft replacement</Button>
        </>}
      </VariantList>
    </Stack>}
  </Stack>;
}
