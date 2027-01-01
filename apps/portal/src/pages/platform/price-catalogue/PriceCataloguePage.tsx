import { useRef, useState } from 'react';
import { Alert, Button, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/DashboardLayout';
import { useStepUp } from '@/components/web-session/useStepUp';
import { useAuth } from '@/contexts/AuthContext';
import {
  listPriceVersions,
  priceCatalogueError,
  savePriceVersion,
  type PriceDraft,
  type PriceKind,
  type PriceVersion,
} from '@/lib/api/price-catalogue';
import { PriceDraftForm } from './PriceDraftForm';
import { PriceVersionCard } from './PriceVersionCard';

const KINDS: Record<PriceKind, string> = {
  PARAMETER: 'Parameters',
  ADDON: 'Add-ons',
  PRICING_RULE: 'Pricing rules',
};

function Workspace({ actor }: { actor: string }) {
  const { runWithStepUp } = useStepUp();
  const [kind, setKind] = useState<PriceKind>('PARAMETER');
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors[cursors.length - 1];
  const list = useQuery({
    queryKey: ['price-catalogue', actor, kind, cursor],
    queryFn: () => listPriceVersions(kind, cursor),
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<PriceVersion>();
  /** One intent for one content, kept through step-up, a lost answer and an undone edit. */
  const intents = useRef(new Map<string, string>());
  const page = list.data;
  const next = page?.next_cursor;
  const mine = page?.operator_id.toLowerCase() === actor.toLowerCase();

  async function submit(change: PriceDraft | string) {
    if (inFlight.current || !mine || list.isFetching || list.isError) return false;
    inFlight.current = true;
    const key = typeof change === 'string' ? change : JSON.stringify(change);
    const intentId = intents.current.get(key) ?? crypto.randomUUID();
    intents.current.set(key, intentId);
    setError('');
    setReceipt(undefined);
    setBusy(true);
    try {
      const saved = await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', () =>
        savePriceVersion(change, intentId)
      );
      intents.current.delete(key);
      setReceipt(saved);
      await list.refetch();
      return true;
    } catch (failure) {
      setError(priceCatalogueError(failure, true));
      return false;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <Stack spacing={2}>
      <Typography component="h1" variant="h4">
        Price catalogue
      </Typography>
      <Typography>The plan builder prices only what is published here.</Typography>
      <Tabs
        value={kind}
        variant="scrollable"
        onChange={(_e, value: PriceKind) => {
          setKind(value);
          setCursors([]);
          setError('');
          setReceipt(undefined);
        }}
      >
        {Object.entries(KINDS).map(([value, label]) => (
          <Tab key={value} value={value} label={label} />
        ))}
      </Tabs>
      <PriceDraftForm key={kind} kind={kind} busy={busy || !mine} submit={submit} />
      {error && <Alert severity="error">{error}</Alert>}
      {receipt && (
        <Alert severity="success">
          {receipt.name}:{' '}
          {receipt.published_by
            ? 'Published.'
            : 'Draft saved. A different operator must publish it.'}
        </Alert>
      )}
      {list.isError ? (
        <Alert severity="error">{priceCatalogueError(list.error)}</Alert>
      ) : !page || list.isFetching ? (
        <Typography role="status">Loading…</Typography>
      ) : !mine ? (
        <Alert severity="error">Your session changed. Sign in again.</Alert>
      ) : (
        <>
          {!page.items.length && <Typography>Nothing on this page.</Typography>}
          {page.items.map((row) => (
            <PriceVersionCard key={row.id} row={row} operator={actor} busy={busy} submit={submit} />
          ))}
        </>
      )}
      <Stack direction="row" justifyContent="space-between">
        <Button disabled={!cursor || busy} onClick={() => setCursors(cursors.slice(0, -1))}>
          Previous
        </Button>
        <Button disabled={!next || busy} onClick={() => next && setCursors([...cursors, next])}>
          Next
        </Button>
      </Stack>
    </Stack>
  );
}

export default function PriceCataloguePage() {
  const { user } = useAuth();
  return (
    <DashboardLayout>
      <Stack sx={{ maxWidth: 880, mx: 'auto', p: 2 }}>
        {user?.id ? (
          <Workspace key={user.id} actor={user.id} />
        ) : (
          <Alert severity="warning">Sign in to view the price catalogue.</Alert>
        )}
      </Stack>
    </DashboardLayout>
  );
}
