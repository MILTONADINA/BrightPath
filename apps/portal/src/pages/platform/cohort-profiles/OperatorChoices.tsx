import { useEffect, useState } from 'react';
import { Alert, Button, Stack, TextField, Typography } from '@mui/material';
import { backendApi } from '@/lib/api/backend-api-client';
import { evidenceFailure } from './operator-evidence-form';
import type { ProfileClaimsView } from '@/hooks/cohort-profiles/cohort-profiles-api';

export interface Choice { value: string; title: string; noProfile?: boolean }
interface Page { next: string | null; rows: (Choice & { rowId: string })[] }

async function choices(schools: boolean, cursor: string | null, search: string, tenants: boolean): Promise<Page> {
  if (schools) {
    const { data } = await backendApi.get<{ items: { id: string; name: string; cohort_key?: string | null }[]; next_cursor: string | null }>(
      '/profile/operator-choices/schools', { params: { cursor: cursor ?? undefined, search: search || undefined } });
    return { next: data.next_cursor, rows: data.items.map(row => ({
      rowId: row.id, value: row.id, noProfile: row.cohort_key === null,
      title: tenants || row.cohort_key === undefined ? row.name : `${row.name} · ${row.cohort_key ?? 'no release profile yet'}`,
    })) };
  }
  const { data } = await backendApi.get<{ items: { profile_key: string; profile_version: number }[]; next_cursor: string | null }>(
    '/profile/operator-choices/profiles', { params: { cursor: cursor ?? undefined } });
  return { next: data.next_cursor, rows: data.items.map(row => ({
    rowId: `${row.profile_version}:${row.profile_key}`, value: row.profile_key, title: `${row.profile_key} · version ${row.profile_version}`,
  })) };
}

export function OperatorChoices({ schools, tenants = false, pick }: { schools: boolean; tenants?: boolean; pick: (row: Choice) => void }) {
  const [cursor, setCursor] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState<Page>();
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    setError('');
    setPage(undefined);
    void choices(schools, cursor, search, tenants).then(result => {
      if (current) setPage(result);
    }).catch(reason => { if (current) setError(evidenceFailure(reason)); });
    return () => { current = false; };
  }, [schools, cursor, search, attempt, tenants]);
  return <Stack spacing={2}>
    <Typography component="h2" variant="h6">{tenants ? 'Choose a tenant' : schools ? 'Choose a school' : 'Choose a release profile'}</Typography>
    {schools && <TextField label={tenants ? 'Search by tenant name' : 'Search by school name'} value={search} slotProps={{ htmlInput: { maxLength: 100 } }}
      onChange={event => { setCursor(null); setSearch(event.target.value); }} />}
    {error ? <Alert severity="error" action={<Button onClick={() => setAttempt(n => n + 1)}>Retry</Button>}>
      {error}
    </Alert> : !page ? <Typography role="status">Loading choices…</Typography> : <>
      {!page.rows.length && <Alert severity="info">{tenants ? 'No tenant matches.' : schools ? 'No school matches.'
        : 'No release profile has been admitted yet. A signed release manifest must be admitted first, and admission needs a release ancestry source configured on the server.'}</Alert>}
      {page.rows.map(row => <Button key={row.rowId} variant="outlined" sx={{ overflowWrap: 'anywhere', minHeight: 48 }}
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
