import { useCallback, useEffect, useRef, useState } from 'react';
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

const path = '/sync/retention-rules';
const LAWFUL_BASES = [
  'LEGAL_OBLIGATION',
  'LEGITIMATE_INTEREST',
  'CONSENT',
  'PUBLIC_INTEREST',
] as const;

const ruleSchema = z.object({
  id: z.uuid(),
  version: z.number(),
  state: z.enum(['draft', 'live', 'ended']),
  period_days: z.number(),
  lawful_basis: z.enum(LAWFUL_BASES),
  basis_reason: z.string(),
});
const stateSchema = z.object({
  live: ruleSchema.nullable(),
  versions: z.array(ruleSchema),
});
const failure = z.object({ response: z.object({ status: z.number() }) });

type RuleState = z.infer<typeof stateSchema>;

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

function refusal(error: unknown) {
  const status = failure.safeParse(error).data?.response.status;
  if (status === 403) return 'Access denied. Ask your school about the retention rule grants.';
  if (status === 404) return 'The school has no published retention rule yet.';
  if (status === 409) return 'Another person must publish this draft, or the rule changed.';
  return 'Could not reach the retention rule. Check your connection.';
}

function RuleScreen() {
  const [state, setState] = useState<RuleState>();
  const [note, setNote] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [periodDays, setPeriodDays] = useState(7);
  const [lawfulBasis, setLawfulBasis] = useState<string>('LEGAL_OBLIGATION');
  const [basisReason, setBasisReason] = useState('');
  const [endReason, setEndReason] = useState('');
  const { intentFor } = useStableIntent();

  function load() {
    return backendApi
      .get<unknown>(path)
      .then((response) => setState(stateSchema.parse(response.data)))
      .catch((error: unknown) => setNote(refusal(error)));
  }
  useEffect(() => {
    void load();
  }, []);

  async function act(content: unknown, body: Record<string, unknown>, done: string) {
    const intentId = intentFor(content);
    setBusy(true);
    setNote(undefined);
    try {
      await backendApi.post(
        path + String((content as { op?: string }).op ?? ''),
        { ...body, intent_id: intentId },
        { headers: { 'Idempotency-Key': intentId } },
      );
      setNote(done);
      await load();
    } catch (error: unknown) {
      setNote(refusal(error));
    } finally {
      setBusy(false);
    }
  }

  const draft = state?.versions.find((version) => version.state === 'draft');

  return (
    <Stack spacing={3}>
      {note && <Alert severity={note.startsWith('Access') || note.startsWith('Could') ? 'error' : 'info'} role="status">{note}</Alert>}

      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={1} aria-live="polite">
          <Typography variant="h6" component="h2">
            The published rule
          </Typography>
          {state?.live ? (
            <>
              <Typography>
                Version {state.live.version}: {state.live.period_days} days, {state.live.lawful_basis}.
              </Typography>
              <Typography>{state.live.basis_reason}</Typography>
            </>
          ) : (
            <Typography role="status">The school has no published retention rule yet.</Typography>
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
            inputProps={{ min: 1, max: 30 }}
            onChange={(event) => setPeriodDays(Number(event.target.value))}
          />
          <Button onClick={() => setPeriodDays(7)}>Use 7 days</Button>
          <TextField
            label="Lawful basis"
            select
            value={lawfulBasis}
            onChange={(event) => setLawfulBasis(event.target.value)}
          >
            {LAWFUL_BASES.map((basis) => (
              <MenuItem key={basis} value={basis}>
                {basis}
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
            disabled={busy}
            onClick={() => {
              void act(
                { op: '/draft', period_days: periodDays, lawful_basis: lawfulBasis, basis_reason: basisReason },
                { period_days: periodDays, lawful_basis: lawfulBasis, basis_reason: basisReason },
                'Draft saved. A different person must publish it.',
              );
            }}
          >
            Draft the rule
          </Button>
          {draft && (
            <Button
              disabled={busy}
              onClick={() => {
                void act(
                  { op: '/publish', rule_id: draft.id, reviewed_version: draft.version },
                  { rule_id: draft.id, reviewed_version: draft.version },
                  'Rule published.',
                );
              }}
            >
              Publish version {draft.version}
            </Button>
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
              label="Reason"
              value={endReason}
              onChange={(event) => setEndReason(event.target.value)}
            />
            <Button
              variant="outlined"
              disabled={busy}
              onClick={() => {
                void act(
                  { op: '/terminate', reason: endReason },
                  { reason: endReason },
                  'Rule ended. Kept reports expire on their own.',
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