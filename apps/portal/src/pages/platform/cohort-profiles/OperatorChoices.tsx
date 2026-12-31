import { useEffect, useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backend-api-client';
import { evidenceFailure } from './operator-evidence-form';
import { fetchCohortPage, fetchManifestPage, type ProfileClaimsView } from '@/hooks/cohort-profiles/cohort-profiles-api';

interface Choice { value: string; title: string }
async function choices(tenants: boolean, cursor: string | null) {
  if (tenants) {
    const page = await fetchCohortPage(cursor);
    return { next: page.next_cursor, rows: page.items.map(row => ({
      value: row.tenant_id, title: `${row.cohort_key} · ${row.tenant_id} · ${row.status}`,
    })) };
  }
  const page = await fetchManifestPage(cursor);
  return { next: page.next_cursor, rows: page.items.map(row => ({
    value: row.profile_key, title: `${row.profile_key} · ${row.cohort_key} · version ${row.profile_version} · ${row.state}`,
  })) };
}

export function OperatorChoices({ tenants, pick }: { tenants: boolean; pick: (row: Choice) => void }) {
  const [cursor, setCursor] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState<Awaited<ReturnType<typeof choices>>>();
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    setError('');
    setPage(undefined);
    void choices(tenants, cursor).then(result => {
      if (current) setPage(result);
    }).catch(reason => { if (current) setError(evidenceFailure(reason)); });
    return () => { current = false; };
  }, [tenants, cursor, attempt]);
  const title = tenants ? 'Choose a tenant by cohort' : 'Choose a profile from a manifest';
  return <Stack spacing={2}>
    <Typography component="h2" variant="h6">{title}</Typography>
    {error ? <Alert severity="error" action={<Button onClick={() => setAttempt(n => n + 1)}>Retry</Button>}>
      {error} This picker requires {tenants ? 'cohort' : 'manifest'} read access.
    </Alert> : !page ? <Typography role="status">Loading choices…</Typography> : <>
      {!page.rows.length && <Alert severity="info">No choices available.</Alert>}
      {page.rows.map((row, index) => <Button key={index} variant="outlined" sx={{ overflowWrap: 'anywhere', minHeight: 48 }}
        onClick={() => pick(row)}>{row.title}</Button>)}
      {page.next && <Button onClick={() => setCursor(page.next)}>Next page</Button>}
      {cursor && <Button onClick={() => setCursor(null)}>First page</Button>}
    </>}
  </Stack>;
}

export function TenantClaims({ tenant }: { tenant: string }) {
  const [view, setView] = useState<ProfileClaimsView>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setError('');
    void backendApi.get<ProfileClaimsView>(`/profile/claims/tenants/${encodeURIComponent(tenant)}`)
      .then(({ data }) => { if (current) setView(data); })
      .catch(reason => { if (current) setError(evidenceFailure(reason)); });
    return () => { current = false; };
  }, [tenant, attempt]);
  if (error) return <Alert severity="error" action={<Button onClick={() => setAttempt(n => n + 1)}>Retry</Button>}>{error}</Alert>;
  if (!view) return <Typography role="status">Loading claims…</Typography>;
  return <Stack spacing={1}>
    <Typography>{view.profile ? `${view.profile.profile_key} · version ${view.profile.version}` : 'No active signed profile.'}</Typography>
    {!view.cells.length && <Alert severity="info">No claims available.</Alert>}
    {view.cells.map(cell => <Typography key={`${cell.dimension}:${cell.subject}`}>
      {cell.dimension} · {cell.label} — {view.profile && cell.status === 'EVIDENCED' ? 'Evidenced' : 'Not yet available'}
    </Typography>)}
  </Stack>;
}
