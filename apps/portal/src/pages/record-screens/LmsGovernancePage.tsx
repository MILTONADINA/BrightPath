import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  FormControlLabel,
  Radio,
  RadioGroup,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { newAcademicIntentId } from '@/lib/api/academic-versions';
import { useActingSchool } from '@/pages/academic/enrolment/useActingSchool';
import { families, text } from './lmsGovernanceStrings';
import { callOperation } from './recordApi';
import { useFirstOpenTab } from './useFirstOpenTab';

type Family = keyof typeof families;
const keys = Object.keys(families) as Family[];
type Choice = { id: string; version: number; label: string };
type Version = {
  sourceId: string;
  sourceVersion: number;
  version: number;
  label: string;
  state: keyof typeof text.states;
  ownDraft: boolean;
  reason: string;
  recordedAt: string;
};
type Sources = { items: Choice[]; after?: string };
type HistoryPage = { items: Version[]; before?: number };
function status(error: unknown) {
  return (error as { response?: { status?: number } })?.response?.status;
}

function Reviews({
  schoolId,
  family,
  refused,
  intents,
}: {
  schoolId: string;
  family: Family;
  refused: (family: Family) => void;
  intents: Map<string, string>;
}) {
  const [history, setHistory] = useState<HistoryPage>();
  const [sources, setSources] = useState<Sources>();
  const [selected, select] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [revision, refresh] = useState(0);
  const sending = useRef(false);
  const head = history?.items[0];
  const source = sources?.items.find((item) => item.id === selected);
  useEffect(() => {
    let current = true;
    setHistory(undefined);
    setSources(undefined);
    select('');
    setBusy(true);
    setError('');
    async function load() {
      const options = { path: { family }, params: { schoolId } };
      const versions = await callOperation<HistoryPage>('LmsGovernanceController_history', options);
      if (!current) return;
      const choices = await callOperation<Sources>('LmsGovernanceController_sources', options);
      if (current) {
        setHistory(versions);
        setSources(choices);
      }
    }
    void load()
      .catch((e) => {
        if (current) {
          setError(text.failure);
          if (status(e) === 403) refused(family);
        }
      })
      .finally(() => {
        if (current) setBusy(false);
      });
    return () => {
      current = false;
    };
  }, [family, schoolId, revision, refused]);
  async function more(kind: 'sources' | 'history') {
    if (!sources || !history || sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      if (kind === 'sources') {
        const next = await callOperation<Sources>('LmsGovernanceController_sources', {
          path: { family },
          params: { schoolId, after: sources.after },
        });
        setSources({ ...next, items: [...sources.items, ...next.items] });
      } else {
        const next = await callOperation<HistoryPage>('LmsGovernanceController_history', {
          path: { family },
          params: { schoolId, before: history.before },
        });
        setHistory({ ...next, items: [...history.items, ...next.items] });
      }
    } catch {
      setError(text.failure);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  async function send(action: 'draft' | 'publish' | 'withdraw') {
    if (sending.current || busy || !reason.trim()) return;
    const data = {
      schoolId,
      action,
      baseVersion: head?.version ?? 0,
      reason: reason.trim(),
      sourceId: action === 'draft' ? source?.id : head?.sourceId,
      sourceVersion: action === 'draft' ? source?.version : head?.sourceVersion,
    };
    const digest = JSON.stringify([family, data]);
    const intentId = intents.get(digest) ?? newAcademicIntentId();
    intents.set(digest, intentId);
    sending.current = true;
    setBusy(true);
    setError('');
    try {
      // backendApi alone owns the session confirmation and its single retry.
      await callOperation('LmsGovernanceController_publish', {
        path: { family },
        headers: { 'Idempotency-Key': intentId },
        data: { ...data, intentId },
      });
      intents.delete(digest);
      setReason('');
      refresh((n) => n + 1);
    } catch (e) {
      const rejected = [403, 409].includes(status(e) ?? 0);
      if (rejected) setHistory(undefined);
      setError(rejected ? text.refused : text.uncertain);
      setBusy(false);
    } finally {
      sending.current = false;
    }
  }
  const disabled = busy || !reason.trim();
  return (
    <Stack spacing={2} aria-busy={busy}>
      {busy && <Typography role="status">{text.loading}</Typography>}
      {error && <Alert severity="error">{error}</Alert>}
      <Button disabled={busy} onClick={() => refresh((n) => n + 1)}>
        {text.refresh}
      </Button>
      {history && sources && (
        <>
          {!head && <Alert severity="info">{text.empty}</Alert>}
          <Typography component="h2" variant="h6">
            {text.evidence}
          </Typography>
          {!sources.items.length && <Alert severity="info">{text.missing}</Alert>}
          <RadioGroup aria-label={text.evidence} value={selected} onChange={(e) => select(e.target.value)}>
            {sources.items.map((row) => (
              <FormControlLabel key={row.id} value={row.id} control={<Radio />} label={row.label} />
            ))}
          </RadioGroup>
          {sources.after && (
            <Button disabled={busy} onClick={() => void more('sources')}>
              {text.moreSources}
            </Button>
          )}
          <TextField
            label={text.reason}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={busy}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <Button disabled={disabled || !source} onClick={() => void send('draft')}>
            {text.draft}
          </Button>
          <Typography component="h2" variant="h6">
            {text.history}
          </Typography>
          {history.items.map((row, i) => (
            <Stack key={row.version}>
              <Typography variant="subtitle1">
                {row.version} · {text.states[row.state]} · {row.label}
              </Typography>
              <Typography>
                {row.reason} · {new Date(row.recordedAt).toLocaleString()}
              </Typography>
              {i === 0 &&
                row.state !== 'withdrawn' &&
                (row.ownDraft ? (
                  <Alert severity="info">{text.separate}</Alert>
                ) : row.state === 'draft' ? (
                  <Button disabled={disabled} onClick={() => void send('publish')}>
                    {text.publish}
                  </Button>
                ) : (
                  <Button disabled={disabled} onClick={() => void send('withdraw')}>
                    {text.withdraw}
                  </Button>
                ))}
            </Stack>
          ))}
          {history.before && (
            <Button disabled={busy} onClick={() => void more('history')}>
              {text.more}
            </Button>
          )}
        </>
      )}
    </Stack>
  );
}
function SchoolReviews({ schoolId }: { schoolId: string }) {
  const { current, pick, refused } = useFirstOpenTab(keys);
  const intents = useRef(new Map<string, string>());
  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        {text.title}
      </Typography>
      <Alert severity="info">{text.notice}</Alert>
      <Tabs
        variant="scrollable"
        aria-label={text.title}
        value={current}
        onChange={(_, key: Family) => pick(key)}
      >
        {keys.map((key) => (
          <Tab value={key} label={families[key]} key={key} />
        ))}
      </Tabs>
      <Reviews
        key={current}
        schoolId={schoolId}
        family={current}
        refused={refused}
        intents={intents.current}
      />
    </Stack>
  );
}
export default function LmsGovernancePage() {
  const { organizationId, personId, ownGrants } = useActingSchool();
  const { profile } = useAuth();
  return organizationId && personId && profile?.tenant_id ? (
    <SchoolReviews
      key={JSON.stringify([profile.tenant_id, organizationId, personId])}
      schoolId={organizationId}
    />
  ) : (
    <Alert severity="info">{ownGrants.isLoading ? text.loading : text.scope}</Alert>
  );
}
