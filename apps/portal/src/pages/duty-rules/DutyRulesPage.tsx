import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Autocomplete, Button, Card, CardContent, LinearProgress, Stack, TextField, Typography } from '@mui/material';
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { useUnsavedDraft } from '@/components/unsaved-input/useUnsavedDraft';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useAuth } from '@/contexts/AuthContext';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';
import { dutyIntent, loadDrafts, sendDuty, type DraftPage, type Duty, type Pair, type Rule } from './duty-api';

export default function DutyRulesPage() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const projection = useCapabilityProjection();
  const platform = useLocation().pathname === '/platform-admin/duty-rules';
  const school = platform ? null : getCurrentOrganizationId();
  const operation = platform ? 'access.duty_rules.platform.draft_list' : 'access.duty_rules.school.draft_list';
  if (!profile?.id || (!platform && !school) || !projectionAdmits(projection, operation)) {
    return <Alert severity="warning">Duty rules are not available in this context.</Alert>;
  }
  return <Workspace key={JSON.stringify([profile.id, profile.tenant_id, school])} actor={profile.id}
    school={school ?? null} mayDraft={platform || projectionAdmits(projection, 'access.duty_conflicts.draft')} />;
}

function Pairs({ pairs, duties }: { pairs: Pair[]; duties: Duty[] }) {
  const name = (id: string) => duties.find(d => d.id === id)?.label ?? `A duty that is no longer offered (${id})`;
  return <ul>{pairs.map(({ operation_a: a, operation_b: b }) =>
    <li key={`${a}:${b}`}>{name(a)} + {name(b)}</li>)}</ul>;
}

function Workspace({ actor, school, mayDraft }: { actor: string; school: string | null; mayDraft: boolean }) {
  const { runWithStepUp } = useStepUp();
  const purpose = school ? 'SCHOOL_DUTY' : 'PLATFORM_ROLE_GRANT';
  const [page, setPage] = useState<DraftPage>();
  const [published, setPublished] = useState<Rule[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [failure, setFailure] = useState(false);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [reason, setReason] = useState('');
  const ids = useRef(new Map<string, string>());
  const sending = useRef(false);
  const active = useRef(false);
  const markSaved = useUnsavedDraft({ first, second, reason }, busy);
  const latest = published.find(r => r.publication?.version_no === page?.current_version);
  const current = published.filter(r => r.publication && Date.parse(r.publication.effective_from) <= Date.now())
    .sort((a, b) => (b.publication?.version_no ?? 0) - (a.publication?.version_no ?? 0))[0];

  useEffect(() => {
    active.current = true;
    let cancelled = false;
    loadDrafts(school, history[history.length - 1]).then(result => {
      if (cancelled) return;
      setPublished(previous => {
        const versions = new Map(previous.map(row => [row.id, row]));
        for (const row of result.items) if (row.publication) versions.set(row.id, row);
        return [...versions.values()].filter(row => row.publication && row.publication.version_no <= result.current_version);
      });
      setPage(result);
    }).catch(() => { if (!cancelled) setFailure(true); });
    return () => { active.current = false; cancelled = true; };
  }, [school, history]);

  function navigate(cursors: string[]) {
    setPage(undefined);
    setFailure(false);
    setHistory(cursors);
  }

  async function submit(suffix: string) {
    if (!page || sending.current) return;
    sending.current = true;
    setBusy(true);
    setNotice('');
    const action = dutyIntent(ids.current, actor, school, suffix, suffix ? undefined : {
      reason, base_version: page.current_version,
      pairs: [...(latest?.pairs ?? []), { operation_a: first, operation_b: second }],
    });
    try {
      await runWithStepUp(purpose, async () => {
        if (!active.current) throw new Error('Context changed');
        await sendDuty(action);
      });
      if (!active.current) return;
      if (!suffix) {
        setReason(''); setFirst(''); setSecond('');
        markSaved({ first: '', second: '', reason: '' });
      }
      setNotice('Saved.');
      navigate([]);
    } catch {
      setNotice('Not confirmed. Check your access and refresh before retrying. School decisions need a named approver.');
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  const displayDuties = [...(page?.duties ?? []), ...(page?.historical_duties ?? [])];
  const picker = (label: string, value: string, set: (v: string) => void) =>
    <Autocomplete disabled={busy} options={page?.duties ?? []} groupBy={d => d.group} getOptionLabel={d => d.label}
      getOptionKey={d => d.id} isOptionEqualToValue={(a, b) => a.id === b.id} value={page?.duties.find(d => d.id === value) ?? null}
      onChange={(_event, duty) => set(duty?.id ?? '')} renderInput={params => <TextField {...params} label={label} />} />;
  const duplicate = latest?.pairs.some(p => [p.operation_a, p.operation_b].includes(first) && [p.operation_a, p.operation_b].includes(second));
  return <Stack spacing={2} sx={{ maxWidth: 760, mx: 'auto', p: 2 }}>
    <Typography variant="h4" component="h1">Duty rules · {school ? 'School' : 'Platform'}</Typography>
    <Typography>A person cannot hold both duties in a pair. School rules add to platform rules.</Typography>
    {notice && <Alert severity={notice === 'Saved.' ? 'success' : 'warning'}>{notice}</Alert>}
    {failure ? <Alert severity="error">Cannot read duty rules. Check your access.</Alert> : !page && <LinearProgress aria-label="Loading duty rules" />}
    <Button disabled={busy} onClick={() => { setPublished([]); navigate([]); }}>Refresh newest</Button>
    {page && <>
      <Typography variant="h6" component="h2">In force</Typography>
      {current ? <><Typography>Version {current.publication?.version_no}</Typography><Pairs pairs={current.pairs} duties={displayDuties} /></>
        : <Typography>{page.current_version ? 'No effective version found on loaded pages. Check older drafts.' : 'Nothing published yet.'}</Typography>}
      {mayDraft && !history.length && <>
        <Typography variant="h6" component="h2">Draft an additional pair</Typography>
        {page.current_version > 0 && !latest && <Alert severity="info">Load older pages to see the latest publication before drafting.</Alert>}
        {picker('First duty', first, setFirst)}{picker('Second duty', second, setSecond)}
        <TextField label="Reason" disabled={busy} value={reason} onChange={e => setReason(e.target.value)} />
        <Button variant="contained" disabled={busy || !first || !second || first === second || duplicate || !reason.trim() || reason.length > 500 || (page.current_version > 0 && !latest)} onClick={() => void submit('')}>Save draft</Button>
      </>}
      <Typography variant="h6" component="h2">Drafts</Typography>
      {!page.items.length && <Typography>No drafts yet.</Typography>}
      {page.items.map((row, index) => {
        const newest = !history.length && !index && !row.publication && row.base_version === page.current_version;
        const independent = row.approval && !school ? row.approval.approved_by !== actor : row.drafted_by !== actor;
        return <Card key={row.id} variant="outlined"><CardContent>
          <Typography>{row.reason} · {new Date(row.drafted_at).toLocaleString()}</Typography>
          <Pairs pairs={row.pairs} duties={displayDuties} />
          <Typography>{row.publication ? `Published version ${row.publication.version_no}` : row.approval ? 'Approved' : 'Draft'}</Typography>
          {newest && independent && <Button disabled={busy} onClick={() => void submit(`/${encodeURIComponent(row.id)}/${row.approval ? 'publications' : 'approvals'}`)}>{row.approval ? 'Publish' : 'Approve'}</Button>}
        </CardContent></Card>;
      })}
      <Stack direction="row">
        <Button disabled={busy || !history.length} onClick={() => navigate(history.slice(0, -1))}>Newer</Button>
        <Button disabled={busy || !page.next_cursor} onClick={() => page.next_cursor && navigate([...history, page.next_cursor])}>Older</Button>
      </Stack>
    </>}
  </Stack>;
}
