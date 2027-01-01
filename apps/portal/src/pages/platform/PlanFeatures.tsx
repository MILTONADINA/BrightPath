import { useRef, useState } from 'react';
import { Alert, Button, Card, CardContent, Chip, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useAuth } from '@/contexts/AuthContext';
import {
  listFeatures, planError, readFeature, saveFeature, type Draft, type FeatureVersion,
} from '@/lib/api/plan-features';
import { PlanFeatureDraft } from './PlanFeatureDraft';

const local = (value: string) => new Date(value).toLocaleString();

function RecordCard({ row, operator, busy, publish }: {
  row: FeatureVersion; operator: string; busy: boolean; publish: (id: string) => void;
}) {
  const own = row.drafted_by.toLowerCase() === operator.toLowerCase();
  return (
    <Card variant="outlined" component="article" sx={{ overflowWrap: 'anywhere' }}>
      <CardContent>
        <Stack spacing={1} alignItems="flex-start">
          <Chip label={row.published_by ? `Published · version ${row.version}` : 'Draft'} />
          <Typography component="h3" variant="h6">{row.plan_tier} · {row.feature_key}</Typography>
          <Typography>{row.is_enabled ? 'On' : 'Off'} · Limit: {row.limit_value ?? 'Not set'}</Typography>
          <Typography>Effective: {local(row.effective_at)}</Typography>
          <Typography>Reason: {row.reason}</Typography>
          <Typography variant="body2">Drafted by {own ? 'you' : row.drafted_by} · {local(row.drafted_at)}</Typography>
          {row.published_by ? (
            <Typography variant="body2">Published by {row.published_by} {row.published_at && `· ${local(row.published_at)}`}</Typography>
          ) : row.superseded ? (
            <Typography variant="body2">A newer draft replaced this one.</Typography>
          ) : own ? (
            <Alert severity="info">A different operator must publish your draft.</Alert>
          ) : (
            <Button variant="outlined" disabled={busy} onClick={() => publish(row.id)}
              aria-label={`Publish ${row.plan_tier} ${row.feature_key} effective ${local(row.effective_at)}`}>
              Publish
            </Button>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

function Workspace({ actor }: { actor: string }) {
  const { runWithStepUp } = useStepUp();
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  const list = useQuery({
    queryKey: ['plan-features', actor, cursor], queryFn: () => listFeatures(cursor),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<FeatureVersion>();
  const intents = useRef(new Map<string, string>());
  const page = list.data;
  const next = page?.next_cursor;

  async function submit(change: Draft | string) {
    if (busy || !page || page.operator_id.toLowerCase() !== actor.toLowerCase()) return false;
    const key = typeof change === 'string' ? change : JSON.stringify(change);
    const intent = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, intent);
    setError('');
    setReceipt(undefined);
    setBusy(true);
    let sending = false;
    try {
      if (typeof change === 'string') {
        const latest = await readFeature(change);
        if (latest.id !== change || latest.published_by || latest.superseded || latest.drafted_by.toLowerCase() === actor.toLowerCase()) {
          setError('This draft is no longer available for you to publish. Refresh the list.');
          void list.refetch();
          return false;
        }
      }
      sending = true;
      const saved = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () => saveFeature(change, intent));
      intents.current.delete(key);
      setReceipt(saved);
      void list.refetch();
      return true;
    } catch (failure) {
      setError(planError(failure, sending));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h4">Plan features</Typography>
      <Typography>Changes affect the catalogue only. Publishing does not activate a school subscription.</Typography>
      <PlanFeatureDraft operator={actor} busy={busy || list.isError || page?.operator_id.toLowerCase() !== actor.toLowerCase()} submit={submit} />
      {busy && <Typography role="status">Checking this change…</Typography>}
      {error && <Alert severity="error">{error}</Alert>}
      {receipt && (
        <Alert severity="success">{receipt.plan_tier} · {receipt.feature_key}: {receipt.published_by
          ? 'Published.' : 'Draft saved. A different operator must publish it.'}</Alert>
      )}
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography component="h2" variant="h6">Drafts and publications</Typography>
        <Button disabled={busy || list.isFetching} onClick={() => void list.refetch()}>Refresh</Button>
      </Stack>
      {list.isError ? <Alert severity="error">{planError(list.error)}</Alert> : !page ? (
        <Typography role="status">Loading changes…</Typography>
      ) : page.operator_id.toLowerCase() !== actor.toLowerCase() ? (
        <Alert severity="error">Your session changed. Sign in again.</Alert>
      ) : (
        <>
          {!page.items.length && <Typography>No changes on this page.</Typography>}
          {page.items.map(row => <RecordCard key={row.id} row={row} operator={actor} busy={busy} publish={(id) => void submit(id)} />)}
        </>
      )}
      <Stack direction="row" justifyContent="space-between">
        <Button disabled={!cursor || busy} onClick={() => setCursors(cursors.slice(0, -1))}>Previous</Button>
        <Button disabled={!next || busy} onClick={() => next && setCursors([...cursors, next])}>Next</Button>
      </Stack>
    </Stack>
  );
}

export default function PlanFeatures() {
  const { user } = useAuth();
  return (
    <DashboardLayout>
      <Stack sx={{ maxWidth: 880, mx: 'auto', p: 2 }}>
        {user?.id ? <Workspace key={user.id} actor={user.id} /> : <Alert severity="warning">Sign in to view plan features.</Alert>}
      </Stack>
    </DashboardLayout>
  );
}
