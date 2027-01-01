import { useRef, useState } from 'react';
import { Alert, Button, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useAuth } from '@/contexts/AuthContext';
import {
  draftMap, listMaps, mapError, publishMap, type MapDraft,
} from '@/lib/api/entitlement-maps';
import { OperationMapCard } from './OperationMapCard';
import { OperationMapDraft } from './OperationMapDraft';

const ROSTER_NOTE =
  'The list opens once the signed operator roster is recorded on this deployment. A rostered operator records it by saving or publishing a draft here; New draft stays available.';

function Workspace({ actor }: { actor: string }) {
  const { runWithStepUp } = useStepUp();
  const [cursors, setCursors] = useState<number[]>([]);
  const cursor = cursors[cursors.length - 1];
  const list = useQuery({
    queryKey: ['operation-maps', actor, cursor], queryFn: () => listMaps(cursor),
    retry: false, gcTime: 0, refetchOnWindowFocus: false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState('');
  const intents = useRef(new Map<string, string>());
  const page = list.data;
  const sameActor = page?.operator_id.toLowerCase() === actor.toLowerCase();

  async function submit(change: MapDraft | number) {
    if (busy || (page ? !sameActor : !list.isError)) return false;
    const key = JSON.stringify(change);
    const intent = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, intent);
    setError('');
    setReceipt('');
    setBusy(true);
    try {
      const saved = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () =>
        typeof change === 'number' ? publishMap(change, intent) : draftMap(change, intent));
      intents.current.delete(key);
      setReceipt(typeof change === 'number'
        ? `Version ${saved.map_version} published.`
        : `Version ${saved.map_version} saved. A different operator must publish it.`);
      void list.refetch();
      return true;
    } catch (failure) {
      setError(mapError(failure, true));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h4">Operation maps</Typography>
      <Typography>Which operations each plan feature covers. A published version is never changed.</Typography>
      <OperationMapDraft operator={actor} busy={busy || (page ? !sameActor : !list.isError)} submit={submit} />
      {busy && <Typography role="status">Saving this change…</Typography>}
      {error && <Alert severity="error">{error}</Alert>}
      {receipt && <Alert severity="success">{receipt}</Alert>}
      <Typography component="h2" variant="h6">Versions</Typography>
      {list.isError && <Alert severity="info">{ROSTER_NOTE}</Alert>}
      {list.isError ? (
        <Alert severity="error" action={<Button onClick={() => void list.refetch()}>Retry</Button>}>
          {mapError(list.error)}
        </Alert>
      ) : !page ? (
        <Typography role="status">Loading versions…</Typography>
      ) : !sameActor ? (
        <Alert severity="error">Your session changed. Sign in again.</Alert>
      ) : (
        <>
          {!page.items.length && <Typography>No map versions yet.</Typography>}
          {page.items.map((row, index) => (
            <OperationMapCard key={row.map_version} row={row} operator={actor} busy={busy}
              newest={!cursor && index === 0}
              publish={(version) => void submit(version)} />
          ))}
        </>
      )}
      <Stack direction="row" justifyContent="space-between">
        <Button disabled={!cursor || busy} onClick={() => setCursors(cursors.slice(0, -1))}>Previous</Button>
        <Button disabled={!page?.next_cursor || busy}
          onClick={() => page?.next_cursor && setCursors([...cursors, page.next_cursor])}>
          Next
        </Button>
      </Stack>
    </Stack>
  );
}

export default function EntitlementOperationMaps() {
  const { user } = useAuth();
  return (
    <DashboardLayout>
      <Stack sx={{ maxWidth: 880, mx: 'auto', p: 2 }}>
        {user?.id ? <Workspace key={user.id} actor={user.id} /> : <Alert severity="warning">Sign in to view operation maps.</Alert>}
      </Stack>
    </DashboardLayout>
  );
}
