import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { namedPermissionLabels } from '@/pages/admin/role-grants/named-permissions.labels';

const path = '/sync/retained-reports';
const pageSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.uuid(),
        report_kind: z.literal('finance.export'),
        as_of_observed_at: z.iso.datetime(),
      })
    )
    .max(100),
  nextCursor: z.uuid().nullable(),
});
const viewSchema = z.object({
  reportId: z.uuid(),
  reportKind: z.literal('finance.export'),
  asOfIdentity: z.string().min(1),
  asOfObservedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
  readAuthority: z.literal('NOT_RENEWED'),
  currentDataImplied: z.literal(false),
});
const failure = z.object({ response: z.object({ status: z.number() }) });

type Selection = { cursor?: string; report?: string };
type Result =
  { page: z.infer<typeof pageSchema> } | { view: z.infer<typeof viewSchema> } | { error: string };

async function read({ cursor, report }: Selection): Promise<Result> {
  if (report) {
    const { data } = await backendApi.get<unknown>(`${path}/${report}`);
    const view = viewSchema.parse(data);
    if (view.reportId !== report || Date.parse(view.expiresAt) <= Date.now()) {
      return { error: 'This report is no longer available.' };
    }
    return { view };
  }
  const response = cursor
    ? await backendApi.get<unknown>(path, { params: { cursor } })
    : await backendApi.get<unknown>(path);
  return { page: pageSchema.parse(response.data) };
}

function message(error: unknown) {
  const status = failure.safeParse(error).data?.response.status;
  if (status === 401 || status === 403) {
    return `Access denied. Verify your sign-in and ask your school about “${namedPermissionLabels['reports.retained.read']}” and “${namedPermissionLabels['finance.export.retrieve']}”.`;
  }
  if (status === 410 || status === 404) return 'This report is no longer available.';
  return 'Could not load retained reports. Check your connection.';
}

function timestamp(value: string) {
  return <time dateTime={value}>{new Date(value).toLocaleString()}</time>;
}

/**
 * J203 / BM-345: one intent id for one content. A lost answer, a trimmed
 * space or an edit that was undone resends the same id; other content, or
 * another acting school, gets a new one. The portal is online-only (LB-18).
 */
function useStableIntent() {
  const ref = useRef<{ digest: string; intentId: string } | null>(null);
  const intentFor = useCallback((content: unknown) => {
    const digest = JSON.stringify(content);
    if (!ref.current || ref.current.digest !== digest) {
      ref.current = { digest, intentId: crypto.randomUUID() };
    }
    return ref.current.intentId;
  }, []);
  return { intentFor };
}

// The kept kind is the one the service already names; the as-of identity is
// PROVISIONAL until the owner rules on how a kept export is named.
const KEEP_CONTENT = { report_kind: 'finance.export', as_of_identity: 'finance-export' };

// No query cache or persisted data: each selection is a new, audited open.
function Picker() {
  const [selection, setSelection] = useState<Selection>({});
  const [result, setResult] = useState<Result>();
  const [keeping, setKeeping] = useState(false);
  const [keepNote, setKeepNote] = useState<string>();
  const { intentFor } = useStableIntent();
  function select(next: Selection) {
    setResult(undefined);
    setSelection(next);
  }
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void read(selection)
      .then((next) => {
        if (!active) return;
        setResult(next);
        if ('view' in next) {
          const remaining = Date.parse(next.view.expiresAt) - Date.now();
          timer = setTimeout(() => setResult({ error: 'This report has expired.' }), remaining);
        }
      })
      .catch((error: unknown) => {
        if (active) setResult({ error: message(error) });
      });
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [selection]);

  async function keep() {
    const intentId = intentFor(KEEP_CONTENT);
    setKeeping(true);
    setKeepNote(undefined);
    try {
      await backendApi.post(
        path,
        { ...KEEP_CONTENT, intent_id: intentId },
        { headers: { 'Idempotency-Key': intentId } },
      );
      setKeepNote('Report kept for offline reading.');
      select({});
    } catch (error: unknown) {
      const status = failure.safeParse(error).data?.response.status;
      setKeepNote(
        status === 404
          ? 'The school has no published retention rule yet.'
          : 'Could not keep the report. Check your connection.',
      );
    } finally {
      setKeeping(false);
    }
  }

  if (!result) return <Typography role="status">Loading retained reports…</Typography>;
  if ('error' in result)
    return (
      <Stack spacing={2}>
        <Alert severity="error">{result.error}</Alert>
        <Button onClick={() => select({})}>Try again</Button>
      </Stack>
    );
  if ('view' in result)
    return (
      <Paper variant="outlined" sx={{ p: 3, overflowWrap: 'anywhere' }}>
        <Stack spacing={2} aria-live="polite">
          <Typography variant="h6" component="h2">
            {result.view.asOfIdentity}
          </Typography>
          <Typography>Snapshot only, not current data. Opening does not extend access.</Typography>
          <Typography>As of {timestamp(result.view.asOfObservedAt)}</Typography>
          <Typography>Expires {timestamp(result.view.expiresAt)}</Typography>
          <Button onClick={() => select({ cursor: selection.cursor })}>Back to reports</Button>
        </Stack>
      </Paper>
    );
  const { items, nextCursor } = result.page;
  return (
    <Stack spacing={2}>
      {keepNote && (
        <Alert severity={keepNote.startsWith('The school') ? 'info' : 'error'} role="status">
          {keepNote}
        </Alert>
      )}
      <Button variant="outlined" disabled={keeping} onClick={() => { void keep(); }}>
        Keep for offline reading
      </Button>
      {items.length === 0 && <Typography role="status">No retained reports available.</Typography>}
      {items.map((item) => (
        <Button
          key={item.id}
          variant="outlined"
          onClick={() => select({ ...selection, report: item.id })}
        >
          Finance export — {timestamp(item.as_of_observed_at)}
        </Button>
      ))}
      {nextCursor && <Button onClick={() => select({ cursor: nextCursor })}>Next page</Button>}
      {selection.cursor && <Button onClick={() => select({})}>First page</Button>}
    </Stack>
  );
}

export default function RetainedReportsPage() {
  const { user, profile } = useAuth();
  return (
    <Stack spacing={3} sx={{ maxWidth: 640, mx: 'auto', p: 2 }}>
      <Typography variant="h4" component="h1">
        Retained reports
      </Typography>
      {user && profile?.tenant_id && <Picker key={`${profile.tenant_id}:${user.id}`} />}
    </Stack>
  );
}