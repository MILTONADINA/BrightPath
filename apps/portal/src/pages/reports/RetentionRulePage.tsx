import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { z } from 'zod';
import { useAuth } from '@/contexts/AuthContext';
import { backendApi } from '@/lib/api/backendApi';
import { useContentIntent } from './useContentIntent';

const path = '/sync/retention-rules';
const LAWFUL_BASES = [
  'LEGAL_OBLIGATION',
  'LEGITIMATE_INTEREST',
  'CONSENT',
  'PUBLIC_INTEREST',
] as const;
const BASIS_NAMES: Record<(typeof LAWFUL_BASES)[number], string> = {
  LEGAL_OBLIGATION: 'Legal obligation',
  LEGITIMATE_INTEREST: 'Legitimate interest',
  CONSENT: 'Consent',
  PUBLIC_INTEREST: 'Public interest',
};

const ruleSchema = z.object({
  id: z.uuid(),
  version: z.number(),
  state: z.enum(['draft', 'live', 'ended']),
  period_days: z.number(),
  lawful_basis: z.enum(LAWFUL_BASES),
  basis_reason: z.string(),
  drafted_by: z.string().nullish(),
});
const stateSchema = z.object({
  live: ruleSchema.nullable(),
  versions: z.array(ruleSchema),
});
const failure = z.object({ response: z.object({ status: z.number() }) });

type RuleState = z.infer<typeof stateSchema>;

function refusal(error: unknown) {
  const status = failure.safeParse(error).data?.response.status;
  if (status === 403) return 'Access denied. Ask your school about the retention rule grants.';
  if (status === 404) return 'This rule is no longer available.';
  if (status === 409) return 'Another person must publish this draft, or the rule changed. The current rule is shown.';
  return 'Could not reach the retention rule. Check your connection.';
}

function RuleScreen() {
  const { user } = useAuth();
  const generation = useRef(0);
  const [state, setState] = useState<RuleState>();
  const [note, setNote] = useState<{ done: boolean; text: string }>();
  const [busy, setBusy] = useState(false);
  const [periodDays, setPeriodDays] = useState(7);
  const [lawfulBasis, setLawfulBasis] = useState<(typeof LAWFUL_BASES)[number]>('LEGAL_OBLIGATION');
  const [basisReason, setBasisReason] = useState('');
  const [endReason, setEndReason] = useState('');
  const sending = useRef(false);
  const { intentFor, taken } = useContentIntent();

  function load() {
    const request = ++generation.current;
    setState(undefined);
    return backendApi
      .get<unknown>(path)
      .then((response) => {
        if (request === generation.current) setState(stateSchema.parse(response.data));
      })
      .catch((error: unknown) => {
        if (request === generation.current) setNote({ done: false, text: refusal(error) });
      });
  }
  useEffect(() => {
    void load();
    const next = generation.current + 1;
    return () => { generation.current = next; };
  }, []);

  async function act(
    step: 'draft' | 'publish' | 'terminate',
    body: Record<string, unknown>,
    done: string
  ) {
    if (sending.current) return;
    sending.current = true;
    const content = { step, ...body };
    const intentId = intentFor(content);
    setBusy(true);
    setNote(undefined);
    try {
      await backendApi.post(
        `${path}/${step}`,
        { ...body, intent_id: intentId },
        { headers: { 'Idempotency-Key': intentId } }
      );
      taken(content);
      setNote({ done: true, text: done });
      if (step === 'draft') setBasisReason('');
      if (step === 'terminate') setEndReason('');
    } catch (error: unknown) {
      setNote({ done: false, text: refusal(error) });
    }
    await load();
    sending.current = false;
    setBusy(false);
  }

  const latest = state?.versions[0];
  const draft = latest?.state === 'draft' && latest.version > (state?.live?.version ?? 0)
    && state?.versions.every((row) => row.version <= latest.version) ? latest : undefined;

  return (
    <Stack spacing={3}>
      {!state && !note && <Typography role="status">Loading retention rule…</Typography>}
      {!state && note && !busy && <Button onClick={() => { setNote(undefined); void load(); }}>Try again</Button>}
      {note && (
        <Alert severity={note.done ? 'success' : 'error'} role="status">
          {note.text}
        </Alert>
      )}

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={1} aria-live="polite">
          <Typography variant="h6" component="h2">
            The published rule
          </Typography>
          {state?.live ? (
            <>
              <Typography>
                Version {state.live.version}: {state.live.period_days} days, {BASIS_NAMES[state.live.lawful_basis]}.
              </Typography>
              <Typography>{state.live.basis_reason}</Typography>
            </>
          ) : (
            state && (
              <Typography role="status">The school has no published retention rule yet.</Typography>
            )
          )}
          {state?.versions.length ? (
            <Typography variant="body2">
              {state.versions.length} version{state.versions.length === 1 ? '' : 's'} on record.
            </Typography>
          ) : null}
        </Stack>
      </Paper>

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography variant="h6" component="h2">
            Draft a rule
          </Typography>
          <TextField
            label="Period in whole days"
            type="number"
            value={periodDays}
            helperText="1 to 30 days"
            slotProps={{ htmlInput: { min: 1, max: 30 } }}
            onChange={(event) => setPeriodDays(Number(event.target.value))}
          />
          <Button onClick={() => setPeriodDays(7)}>Use 7 days</Button>
          <TextField
            label="Lawful basis"
            select
            value={lawfulBasis}
            onChange={(event) => setLawfulBasis(event.target.value as (typeof LAWFUL_BASES)[number])}
          >
            {LAWFUL_BASES.map((basis) => (
              <MenuItem key={basis} value={basis}>
                {BASIS_NAMES[basis]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Short reason"
            value={basisReason}
            onChange={(event) => setBasisReason(event.target.value)}
          />
          <Button
            variant="outlined"
            disabled={
              busy || !state ||
              !basisReason.trim() ||
              !Number.isInteger(periodDays) ||
              periodDays < 1 ||
              periodDays > 30
            }
            onClick={() => {
              void act(
                'draft',
                {
                  period_days: periodDays,
                  lawful_basis: lawfulBasis,
                  basis_reason: basisReason.trim(),
                },
                'Draft saved. A different person must publish it.'
              );
            }}
          >
            Draft the rule
          </Button>
          {draft && (
            <Stack spacing={1}>
              <Typography>
                Version {draft.version} waits for a second person: {draft.period_days} days,{' '}
                {BASIS_NAMES[draft.lawful_basis]}. {draft.basis_reason}
              </Typography>
              {draft.drafted_by && draft.drafted_by !== user?.id && <Button
                disabled={busy}
                onClick={() => {
                  void act(
                    'publish',
                    { rule_id: draft.id, reviewed_version: draft.version },
                    'Rule published.'
                  );
                }}
              >
                Publish version {draft.version}
              </Button>}
            </Stack>
          )}
        </Stack>
      </Paper>

      {state?.live && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Typography variant="h6" component="h2">
              End the rule
            </Typography>
            <TextField
              label="Reason for ending"
              value={endReason}
              onChange={(event) => setEndReason(event.target.value)}
            />
            <Button
              variant="outlined"
              disabled={busy || !endReason.trim()}
              onClick={() => {
                if (!state.live) return;
                void act(
                  'terminate',
                  { reason: endReason.trim(), reviewed_version: state.live.version },
                  'Rule ended. Kept reports expire on their own.'
                );
              }}
            >
              End the published rule
            </Button>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}

export default function RetentionRulePage() {
  const { user, profile } = useAuth();
  return (
    <Stack spacing={3} sx={{ maxWidth: 640, mx: 'auto', p: 2 }}>
      <Typography variant="h4" component="h1">
        Retention rule
      </Typography>
      {user && profile?.tenant_id && <RuleScreen key={`${profile.tenant_id}:${user.id}`} />}
    </Stack>
  );
}
