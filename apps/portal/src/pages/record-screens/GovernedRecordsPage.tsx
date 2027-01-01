import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useAuth } from '@/contexts/AuthContext';
import { useStepUp } from '@/components/web-session/useStepUp';
import { newAcademicIntentId } from '@/lib/api/academic-versions';
import { useOnline } from '@/pages/academic/versions/academic-version-helpers';
import { callOperation, type Choice } from './recordApi';
import { words as w } from './governedStrings';

type Family = 'EvidenceHoldsController' | 'JobRetentionController' | 'WebhookRetentionController';
interface Version {
  id: string;
  subject: string;
  own: boolean;
  state: keyof typeof w.states;
  created: string;
  reason: string;
  expires?: string;
  first?: number;
  second?: number;
}
interface Page {
  data: Version[];
  choices: Choice[];
  before?: string;
  after?: string;
}

export default function GovernedRecordsPage() {
  const { profile, getCurrentOrganizationId } = useAuth();
  const { pathname } = useLocation();
  const slug = pathname.split('/').filter(Boolean).pop();
  const family =
    slug === 'evidence-holds'
      ? 'EvidenceHoldsController'
      : slug === 'job-retention'
        ? 'JobRetentionController'
        : slug === 'webhook-retention'
          ? 'WebhookRetentionController'
          : null;
  const school = getCurrentOrganizationId();
  const online = useOnline();
  if (!family || !profile?.id || (family === 'EvidenceHoldsController' && !school))
    return <Alert severity="warning">{w.refused}</Alert>;
  const scope = JSON.stringify([family, profile.tenant_id, profile.id, school]);
  return <Records key={scope} family={family} online={online} />;
}

function Records({ family, online }: { family: Family; online: boolean }) {
  const labels = w[family];
  const files = family === 'EvidenceHoldsController';
  const { runWithStepUp } = useStepUp();
  const [params, setParams] = useState<{ before?: string; after?: string }>({});
  const [page, setPage] = useState<Page>();
  const [reason, setReason] = useState('');
  const [subject, setSubject] = useState('');
  const [expires, setExpires] = useState('');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const intents = useRef(new Map<string, string>());
  const sending = useRef(false);
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    let current = true;
    setPage(undefined);
    if (!online) return;
    const load = () => callOperation<Page>(`${family}_list`, { params });
    const reply = files ? load() : runWithStepUp('PLATFORM_TENANT_LIFECYCLE', load);
    void reply.then(
      (data) => {
        if (current) setPage(data);
      },
      () => {
        if (current) setNotice(w.refused);
      }
    );
    return () => {
      current = false;
    };
  }, [family, files, online, params, runWithStepUp]);

  function refresh(next: typeof params = {}) {
    setPage(undefined);
    setSubject('');
    setNotice('');
    setParams(next);
  }
  async function send(act: 'draft' | 'publish' | 'withdraw', body: object) {
    if (sending.current || !online) return;
    sending.current = true;
    setBusy(true);
    setNotice('');
    const key = JSON.stringify([act, body]);
    const id = intents.current.get(key) ?? newAcademicIntentId();
    intents.current.set(key, id);
    const run = () => {
      if (!live.current || !navigator.onLine) return Promise.reject(new Error(w.offline));
      return callOperation(`${family}_${act}`, {
        data: { ...body, intent_id: id },
        headers: { 'Idempotency-Key': id },
      });
    };
    try {
      if (files) await run();
      else await runWithStepUp('PLATFORM_TENANT_LIFECYCLE', run);
      intents.current.delete(key);
      if (!live.current) return;
      refresh();
      setReason('');
      setFirst('');
      setSecond('');
      setExpires('');
      setNotice(w.saved);
    } catch {
      setNotice(w.failed);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  function draft() {
    const text = reason.trim();
    if (files)
      return send('draft', { targetId: subject, purpose: text, expiresAt: new Date(expires).toISOString() });
    if (family === 'JobRetentionController')
      return send('draft', {
        queue: subject,
        reason: text,
        completedRetentionDays: Number(first),
        terminalRetentionDays: Number(second),
      });
    return send('draft', {
      decisionRef: text,
      outboxRetentionDays: Number(first),
      historyRetentionDays: Number(second),
    });
  }
  const valid =
    reason.trim() &&
    (!labels.choice || subject) &&
    (files ? Date.parse(expires) > Date.now() : Number(first) > 0 && Number(second) > 0);
  return (
    <Stack spacing={2} sx={{ maxWidth: 760, mx: 'auto', p: 2 }}>
      <Typography variant="h4" component="h1">
        {labels.title}
      </Typography>
      <Typography>{w.review}</Typography>
      {!online && <Alert severity="warning">{w.offline}</Alert>}
      {notice && <Alert severity={notice === w.saved ? 'success' : 'warning'}>{notice}</Alert>}
      <Button disabled={busy || !online} onClick={() => refresh()}>
        {params.before || params.after ? w.start : w.refresh}
      </Button>
      {online && !page && notice !== w.refused && <Typography role="status">{w.loading}</Typography>}
      {online && page && (
        <>
          <Stack
            component="form"
            spacing={2}
            onSubmit={(e) => {
              e.preventDefault();
              if (valid) void draft();
            }}
          >
            {labels.choice &&
              (page.choices.length ? (
                <TextField
                  label={labels.choice}
                  select
                  required
                  value={subject}
                  disabled={busy}
                  onChange={(e) => setSubject(e.target.value)}
                >
                  {page.choices.map((c) => (
                    <MenuItem key={c.value} value={c.value}>
                      {c.label}
                    </MenuItem>
                  ))}
                </TextField>
              ) : (
                <Alert severity="info">{labels.empty}</Alert>
              ))}
            {page.after && (
              <Button disabled={busy} onClick={() => refresh({ ...params, after: page.after })}>
                {w.next}
              </Button>
            )}
            {files ? (
              <TextField
                required
                disabled={busy}
                type="datetime-local"
                label={w.expires}
                slotProps={{ inputLabel: { shrink: true } }}
                value={expires}
                onChange={(e) => setExpires(e.target.value)}
              />
            ) : (
              [labels.first, labels.second].map((label, i) => (
                <TextField
                  key={label}
                  required
                  disabled={busy}
                  type="number"
                  label={label}
                  slotProps={{ htmlInput: { min: 1, max: 2147483647, step: 1 } }}
                  value={i ? second : first}
                  onChange={(e) => (i ? setSecond : setFirst)(e.target.value)}
                />
              ))
            )}
            <TextField
              required
              disabled={busy}
              label={w.reason}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 200 } }}
            />
            <Button type="submit" variant="contained" disabled={busy || !valid}>
              {w.save}
            </Button>
          </Stack>
          <Typography variant="h5" component="h2">
            {w.history}
          </Typography>
          {!page.data.length && <Typography>{w.none}</Typography>}
          {page.data.map((v) => (
            <Paper component="article" key={v.id} sx={{ p: 2, overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle1">
                {w.states[v.state]} · {new Date(v.created).toLocaleString()}
              </Typography>
              <Typography>
                {page.choices.find((c) => c.value === v.subject)?.label ?? (labels.choice ? v.subject : '')}
              </Typography>
              <Box>{v.reason}</Box>
              <Typography>
                {v.expires
                  ? `${w.expires}: ${new Date(v.expires).toLocaleString()}`
                  : `${labels.first}: ${v.first} · ${labels.second}: ${v.second}`}
              </Typography>
              {v.state === 'DRAFT' && (
                <Button
                  disabled={busy}
                  onClick={() => void send(v.own ? 'withdraw' : 'publish', { draftId: v.id })}
                >
                  {v.own ? w.withdraw : w.publish}
                </Button>
              )}
            </Paper>
          ))}
          {page.before && (
            <Button disabled={busy} onClick={() => refresh({ ...params, before: page.before })}>
              {w.more}
            </Button>
          )}
        </>
      )}
    </Stack>
  );
}
