/**
 * US-46.3 / FR-005: capacity and the registration window come only from a
 * versioned registration policy with school-supplied values; nothing is
 * defaulted. Holds are refused until a durable expiry job exists, so held
 * minutes is fixed at 0. The window is entered in school-local time and sent
 * as an exact instant; a time that a clock change skips or repeats is refused.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  useAlumniEventIntent,
  useCreateAlumniEventPolicy,
  useVersionAlumniEventPolicy,
} from '@/hooks/useAlumniEventSetup';
import type { AlumniEventPolicyView } from '@/lib/api/alumni-event-setup';
import { readAlumniEventProblem, versionsOf, type AlumniEventProblem } from './alumniEventProblem';
import { POLICY_FIELD_COPY, STATE_COPY, codeLine, intervalLine } from './alumniEventEditorCopy';
import { checkLocalWallClock, joinLocal, splitLocal, utcToLocalWall } from './alumniEventLocalTime';

interface Props {
  organizationId: string;
  timezone: string | null;
  /** When set, the form appends a new version of this policy (CAS). */
  base: AlumniEventPolicyView | null;
  onSaved: (policy: AlumniEventPolicyView) => void;
  onCancel: () => void;
}

function initial(base: AlumniEventPolicyView | null, timezone: string | null) {
  const open = splitLocal(base && timezone ? utcToLocalWall(base.window_start, timezone) : '');
  const close = splitLocal(base && timezone ? utcToLocalWall(base.window_end, timezone) : '');
  return {
    capacity: base ? String(base.capacity) : '',
    openDate: open.date,
    openTime: open.time,
    closeDate: close.date,
    closeTime: close.time,
    waitlist: base?.waitlist_enabled ?? false,
  };
}

function problemLines(problem: AlumniEventProblem): string[] {
  if (problem.kind === 'conflict') {
    const { yours, current } = versionsOf(problem);
    return [`Someone saved a newer version of this policy. You edited version ${yours ?? '?'}; the server has version ${current ?? '?'}. Close this form and open the newest version.`];
  }
  if (problem.kind === 'denied') return ['You do not have permission to manage registration policies.'];
  if (problem.kind === 'disabled') return [STATE_COPY.disabled];
  if (problem.kind === 'offline') return [STATE_COPY.offline];
  if (problem.kind === 'indeterminate') return [STATE_COPY.indeterminate];
  if (problem.kind === 'intent_reused') return [STATE_COPY.intentReused];
  const fields = problem.fields.map((f) => POLICY_FIELD_COPY[f] ?? `Refused: ${f}`);
  return [codeLine(problem.code, 'The policy could not be saved.'), ...fields];
}

export function RegistrationPolicyForm({ organizationId, timezone, base, onSaved, onCancel }: Props) {
  const [form, setForm] = useState(() => initial(base, timezone));
  const [problem, setProblem] = useState<AlumniEventProblem | null>(null);
  const intent = useAlumniEventIntent();
  const create = useCreateAlumniEventPolicy();
  const version = useVersionAlumniEventPolicy();
  const pending = create.isPending || version.isPending;

  const capacity = Number(form.capacity);
  const capacityOk = /^\d+$/.test(form.capacity) && capacity >= 1 && capacity <= 100000;
  const open = checkLocalWallClock(joinLocal(form.openDate, form.openTime), timezone);
  const close = checkLocalWallClock(joinLocal(form.closeDate, form.closeTime), timezone);
  const orderOk = open.ok && close.ok && close.utc.getTime() > open.utc.getTime();
  const ready = capacityOk && orderOk && !pending;

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setProblem(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const save = async () => {
    if (!open.ok || !close.ok || !capacityOk) return;
    const values = {
      capacity,
      window_start: open.utc.toISOString(),
      window_end: close.utc.toISOString(),
      waitlist_enabled: form.waitlist,
      hold_minutes: 0 as const,
    };
    setProblem(null);
    try {
      const saved = base
        ? await version.mutateAsync({
            policyId: base.policy_id,
            input: { ...values, expected_version: base.version },
            intentId: intent.intentFor({ policyId: base.policy_id, base: base.version, values }),
          })
        : await create.mutateAsync({
            input: { ...values, organization_id: organizationId },
            intentId: intent.intentFor({ organizationId, values }),
          });
      intent.settle();
      onSaved(saved);
    } catch (error) {
      const next = readAlumniEventProblem(error);
      if (next.kind !== 'indeterminate' && next.kind !== 'offline') intent.settle();
      setProblem(next);
    }
  };

  const windowLine = !open.ok && form.openDate
    ? intervalLine(open.code)
    : !close.ok && form.closeDate
      ? intervalLine(close.code)
      : open.ok && close.ok && !orderOk
        ? POLICY_FIELD_COPY.window_order
        : null;

  return (
    <Box
      component="section"
      aria-label={base ? `New version of registration policy version ${base.version}` : 'New registration policy'}
      sx={{ display: 'flex', flexDirection: 'column', gap: 2, p: 2, border: 1, borderColor: 'divider', borderRadius: 1 }}
    >
      <Typography variant="subtitle2">
        {base ? `New version of policy (currently version ${base.version})` : 'New registration policy'}
      </Typography>
      <TextField
        label="Capacity (places)"
        type="number"
        required
        value={form.capacity}
        onChange={(e) => set('capacity', e.target.value)}
        error={form.capacity !== '' && !capacityOk}
        helperText={form.capacity !== '' && !capacityOk ? POLICY_FIELD_COPY.capacity : 'Every guest uses one place.'}
        slotProps={{ htmlInput: { min: 1, max: 100000, step: 1 } }}
      />
      <Typography variant="body2" color="text.secondary">
        Registration window, in the school time zone{timezone ? ` (${timezone})` : ''}.
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <TextField type="date" label="Opens on" required value={form.openDate} onChange={(e) => set('openDate', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField type="time" label="Opens at" required value={form.openTime} onChange={(e) => set('openTime', e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }} />
        <TextField type="date" label="Closes on" required value={form.closeDate} onChange={(e) => set('closeDate', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField type="time" label="Closes at" required value={form.closeTime} onChange={(e) => set('closeTime', e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }} />
      </Box>
      {windowLine && <Alert severity="warning">{windowLine}</Alert>}
      <FormControlLabel
        control={<Switch checked={form.waitlist} onChange={(e) => set('waitlist', e.target.checked)} sx={{ m: 0.5 }} />}
        label={form.waitlist ? 'Waiting list: on' : 'Waiting list: off (requests are refused when full)'}
      />
      <Typography variant="body2" color="text.secondary">
        Held places: not available yet (0 minutes). A place is only ever registered, waiting or refused.
      </Typography>
      {problem && (
        <Alert severity="error" role="alert">
          {problemLines(problem).map((line) => (
            <Box component="span" key={line} sx={{ display: 'block' }}>{line}</Box>
          ))}
        </Alert>
      )}
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        <Button onClick={onCancel} sx={{ minHeight: 48 }}>Cancel</Button>
        <Button variant="contained" onClick={() => void save()} disabled={!ready} sx={{ minHeight: 48 }}>
          {pending ? 'Saving…' : problem?.kind === 'indeterminate' ? 'Check status' : base ? 'Save new policy version' : 'Create policy'}
        </Button>
      </Box>
    </Box>
  );
}
