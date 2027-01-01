/**
 * The list a plan draft and an operation map pick features from (feature 36
 * J135): one operator drafts an entry, another publishes it. The backend
 * decides; this screen only presents its answer.
 */
import { useRef, useState, type FormEvent } from 'react';
import { Alert, Button, Card, CardContent, FormControlLabel, Stack, Switch, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useStepUp } from '@/components/web-session/useStepUp';
import { listFeatureEntries, saveFeatureEntry, type FeatureEntry, type FeatureEntryDraft } from '@/lib/api/plan-feature-catalog';
import { planError } from '@/lib/api/plan-features';

const EMPTY = { feature_key: '', name: '', description: '', is_active: true, reason: '' };
const KEY = /^[a-z0-9][a-z0-9._-]{0,99}$/;

function EntryCard({ row, own, busy, publish, change }: {
  row: FeatureEntry; own: boolean; busy: boolean; publish: () => void; change: () => void;
}) {
  return (
    <Card variant="outlined" component="article" sx={{ overflowWrap: 'anywhere' }}>
      <CardContent>
        <Stack spacing={1} alignItems="flex-start">
          <Typography component="h3" variant="subtitle1">{row.name} ({row.feature_key})</Typography>
          <Typography>{row.is_active ? 'Offered' : 'Withdrawn'} · Reason: {row.reason}</Typography>
          {row.newest && (
            <Button disabled={busy} onClick={change} aria-label={`Change feature ${row.feature_key}`}>Change</Button>
          )}
          {row.published_by ? (
            <Typography variant="body2">Published</Typography>
          ) : !row.newest ? (
            <Alert severity="info">A newer draft of this feature replaces this one.</Alert>
          ) : own ? (
            <Alert severity="info">A different operator must publish your draft.</Alert>
          ) : (
            <Button variant="outlined" disabled={busy} onClick={publish} aria-label={`Publish feature ${row.feature_key}`}>
              Publish
            </Button>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function PlanFeatureCatalogSection({ actor }: { actor: string }) {
  const { runWithStepUp } = useStepUp();
  const client = useQueryClient();
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  const list = useQuery({
    queryKey: ['plan-feature-catalog', actor, cursor], queryFn: () => listFeatureEntries(cursor),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  // An existing feature is picked from the list, so its key is never typed again.
  const [picked, setPicked] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  // One intent for one content, kept through step-up, a lost answer and an undone edit.
  const intents = useRef(new Map<string, string>());
  const page = list.data;
  const mine = !page || page.operator_id.toLowerCase() === actor.toLowerCase();
  const ready = KEY.test(form.feature_key) && form.name.trim() && form.reason.trim() && !busy && mine;

  async function submit(change: FeatureEntryDraft | string) {
    const content = typeof change === 'string' ? change : JSON.stringify(change);
    const intent = intents.current.get(content) ?? crypto.randomUUID();
    intents.current.set(content, intent);
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () => saveFeatureEntry(change, intent));
      intents.current.delete(content);
      if (typeof change === 'string') {
        setNotice('Published.');
        void client.invalidateQueries({ queryKey: ['plan-choices'] });
      } else {
        setForm(EMPTY);
        setPicked(false);
        setNotice('Draft saved. A different operator must publish it.');
      }
      void list.refetch();
    } catch (failure) {
      setError(planError(failure, true));
    } finally {
      setBusy(false);
    }
  }

  function send(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    void submit({
      feature_key: form.feature_key, name: form.name.trim(), is_active: form.is_active, reason: form.reason.trim(),
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
    });
  }

  return (
    <Stack spacing={2} component="section" aria-label="Feature list">
      <Typography component="h2" variant="h6">Feature list</Typography>
      <Stack component="form" spacing={2} onSubmit={send}>
        <TextField label="New feature key" required disabled={busy || picked} value={form.feature_key}
          helperText="Lower case, for example fees.sms. To change a feature, use Change on its entry."
          onChange={(e) => setForm({ ...form, feature_key: e.target.value })} />
        <TextField label="Feature name" required disabled={busy} value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextField label="Description (optional)" multiline disabled={busy} value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <FormControlLabel label={form.is_active ? 'Offered' : 'Withdrawn'} control={
          <Switch checked={form.is_active} disabled={busy} onChange={(_, checked) => setForm({ ...form, is_active: checked })} />
        } />
        <TextField label="Why this change" required multiline disabled={busy} value={form.reason}
          onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        <Button type="submit" variant="contained" disabled={!ready}>Save feature draft</Button>
        {picked && (
          <Button disabled={busy} onClick={() => { setForm(EMPTY); setPicked(false); }}>Start a new feature</Button>
        )}
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {notice && <Alert severity="success">{notice}</Alert>}
      {list.isError ? (
        <Alert severity="error">The feature list could not be loaded.</Alert>
      ) : !page ? (
        <Typography role="status">Loading the feature list…</Typography>
      ) : !mine ? (
        <Alert severity="error">Your session changed. Sign in again.</Alert>
      ) : (
        <>
          {!page.items.length && <Typography>No feature drafts on this page.</Typography>}
          {page.items.map((row) => (
            <EntryCard key={row.id} row={row} busy={busy} publish={() => void submit(row.id)}
              own={row.drafted_by.toLowerCase() === actor.toLowerCase()}
              change={() => {
                setPicked(true);
                setForm({
                  feature_key: row.feature_key, name: row.name, description: row.description ?? '',
                  is_active: row.is_active, reason: '',
                });
              }} />
          ))}
          <Stack direction="row" justifyContent="space-between">
            <Button disabled={!cursor || busy} onClick={() => setCursors(cursors.slice(0, -1))}>Earlier features</Button>
            <Button disabled={!page.next_cursor || busy}
              onClick={() => page.next_cursor && setCursors([...cursors, page.next_cursor])}>More features</Button>
          </Stack>
        </>
      )}
    </Stack>
  );
}
