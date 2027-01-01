import { useRef, useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useAuth } from '@/contexts/AuthContext';
import {
  catalogueError, listCatalogue, saveCatalogue, type CatalogueDraft, type CatalogueVersion,
} from '@/lib/api/feature-catalogue';
import { FeatureCatalogueDraft } from './FeatureCatalogueDraft';
import { FeatureCatalogueRecord } from './FeatureCatalogueRecord';

function Workspace({ actor }: { actor: string }) {
  const { runWithStepUp } = useStepUp();
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  const list = useQuery({
    queryKey: ['feature-catalogue', actor, cursor], queryFn: () => listCatalogue(cursor),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<CatalogueVersion>();
  const intents = useRef(new Map<string, string>());
  const page = list.data;
  const next = page?.next_cursor;
  const mine = page?.operator_id.toLowerCase() === actor.toLowerCase();

  async function submit(change: CatalogueDraft | string) {
    if (inFlight.current || !mine || list.isFetching || list.isError) return false;
    inFlight.current = true;
    const key = typeof change === 'string' ? change : JSON.stringify(change);
    // Kept until the server confirms: an unknown outcome is retried as itself.
    const intentId = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, intentId);
    setError('');
    setReceipt(undefined);
    setBusy(true);
    try {
      const saved = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () => saveCatalogue(change, intentId));
      intents.current.delete(key);
      setReceipt(saved);
      await list.refetch();
      return true;
    } catch (failure) {
      setError(catalogueError(failure, true));
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h4">Feature catalogue</Typography>
      <Typography>Plans can name only the features published here.</Typography>
      <FeatureCatalogueDraft busy={busy || !mine} submit={submit} />
      {error && <Alert severity="error">{error}</Alert>}
      {receipt && (
        <Alert severity="success">{receipt.key}: {receipt.published_by
          ? 'Published.' : 'Draft saved. A different operator must publish it.'}</Alert>
      )}
      <Stack direction="row" alignItems="center" justifyContent="space-between">
        <Typography component="h2" variant="h6">Versions</Typography>
        <Button disabled={busy || list.isFetching} onClick={() => void list.refetch()}>Refresh</Button>
      </Stack>
      {list.isError ? <Alert severity="error">{catalogueError(list.error)}</Alert> : !page || list.isFetching ? (
        <Typography role="status">Loading features…</Typography>
      ) : !mine ? (
        <Alert severity="error">Your session changed. Sign in again.</Alert>
      ) : (
        <>
          {!page.items.length && <Typography>No features on this page.</Typography>}
          {page.items.map(row => (
            <FeatureCatalogueRecord key={row.id} row={row} operator={actor} busy={busy} submit={submit} />
          ))}
        </>
      )}
      <Stack direction="row" justifyContent="space-between">
        <Button disabled={!cursor || busy} onClick={() => setCursors(cursors.slice(0, -1))}>Previous</Button>
        <Button disabled={!next || busy} onClick={() => next && setCursors([...cursors, next])}>Next</Button>
      </Stack>
    </Stack>
  );
}

export default function FeatureCatalogue() {
  const { user } = useAuth();
  return (
    <DashboardLayout>
      <Stack sx={{ maxWidth: 880, mx: 'auto', p: 2 }}>
        {user?.id ? <Workspace key={user.id} actor={user.id} /> : <Alert severity="warning">Sign in to view the feature catalogue.</Alert>}
      </Stack>
    </DashboardLayout>
  );
}
