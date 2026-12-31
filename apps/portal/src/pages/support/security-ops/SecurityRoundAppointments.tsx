/**
 * Feature 33 FR-019: a named approver appoints an officer to a guard round.
 * Both are picked from published lists and every completion rule is stated by
 * the approver: nothing is preselected.
 */
import { useState } from 'react';
import { Alert, Button, MenuItem, Paper, Stack, TextField } from '@mui/material';
import {
  useRoundAppoint,
  useRoundAppointmentOptions,
  type RoundOption,
} from '@/hooks/useSecurityRoundAppointments';
import {
  SecurityOpsLoading,
  SecurityOpsLoadMore,
  SecurityOpsPage,
  SecurityOpsRefusal,
} from './SecurityOpsStates';

const NEW_ROUND = 'new';
const REFERENCE = /^[a-zA-Z][a-zA-Z0-9_.:-]{0,159}$/;
const RULES = [
  ['require_location_fix', 'Location fix required'],
  ['require_capture_in_window', 'Capture must be inside the window'],
  ['allow_late', 'Late submission allowed'],
] as const;
const EMPTY = {
  round: '',
  officer: '',
  checkpoints: '',
  start: '',
  end: '',
  require_location_fix: '',
  require_capture_in_window: '',
  allow_late: '',
  reason: '',
  evidence: '',
};

function Picker(props: {
  label: string;
  value: string;
  options: RoundOption[];
  onChange: (value: string) => void;
}) {
  return (
    <TextField select label={props.label} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
      {props.options.map((option) => (
        <MenuItem key={option.id} value={option.id} sx={{ minHeight: 48 }}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  );
}

export default function SecurityRoundAppointments() {
  const officers = useRoundAppointmentOptions('officer');
  const rounds = useRoundAppointmentOptions('round');
  const appoint = useRoundAppoint();
  const [newRoundId, setNewRoundId] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState(EMPTY);
  const set = (key: keyof typeof EMPTY) => (value: string) => {
    appoint.reset();
    setForm((current) => ({ ...current, [key]: value }));
  };

  const checkpoints = form.checkpoints.split('\n').map((c) => c.trim()).filter(Boolean);
  const valid =
    !!form.round &&
    !!form.officer &&
    checkpoints.length >= 1 &&
    checkpoints.length <= 30 &&
    new Set(checkpoints).size === checkpoints.length &&
    checkpoints.every((c) => c.length <= 120) &&
    !!form.start &&
    form.end > form.start &&
    RULES.every(([key]) => form[key] !== '') &&
    REFERENCE.test(form.reason) &&
    REFERENCE.test(form.evidence);

  const submit = () => {
    const body = {
      round_id: form.round === NEW_ROUND ? newRoundId : form.round,
      officer_id: form.officer,
      window_start: new Date(form.start).toISOString(),
      window_end: new Date(form.end).toISOString(),
      required_checkpoints: checkpoints,
      require_location_fix: form.require_location_fix === 'yes',
      require_capture_in_window: form.require_capture_in_window === 'yes',
      allow_late: form.allow_late === 'yes',
      reason_reference: form.reason,
      evidence_reference: form.evidence,
    };
    // A saved "New round" id is spent; a failed save keeps it for the retry.
    appoint.mutate(body, {
      onSuccess: () => {
        if (form.round === NEW_ROUND) setNewRoundId(crypto.randomUUID());
      },
    });
  };

  const failed = officers.error ? officers : rounds.error ? rounds : null;
  const field = (key: keyof typeof EMPTY, label: string, extra: object = {}) => (
    <TextField label={label} value={form[key]} onChange={(e) => set(key)(e.target.value)} {...extra} />
  );
  const when = { type: 'datetime-local', slotProps: { inputLabel: { shrink: true } } };

  return (
    <SecurityOpsPage
      title="Guard round appointments"
      description="Appoint an officer to a round. Only your school's named approver can."
      errors={[officers.error, rounds.error]}
    >
      {failed ? (
        <SecurityOpsRefusal error={failed.error} load onRetry={() => void failed.refetch()} />
      ) : officers.isLoading || rounds.isLoading ? (
        <SecurityOpsLoading label="Loading officers and rounds" />
      ) : (
        <Paper variant="outlined" sx={{ p: 2, mt: 2 }}>
          <Stack spacing={2}>
            <Picker
              label="Round"
              value={form.round}
              onChange={set('round')}
              options={[{ id: NEW_ROUND, label: 'New round' }, ...(rounds.data?.pages.flatMap((p) => p.data) ?? [])]}
            />
            <SecurityOpsLoadMore
              hasMore={rounds.hasNextPage}
              loading={rounds.isFetchingNextPage}
              onMore={() => void rounds.fetchNextPage()}
            />
            <Picker
              label="Officer"
              value={form.officer}
              onChange={set('officer')}
              options={officers.data?.pages.flatMap((p) => p.data) ?? []}
            />
            <SecurityOpsLoadMore
              hasMore={officers.hasNextPage}
              loading={officers.isFetchingNextPage}
              onMore={() => void officers.fetchNextPage()}
            />
            {field('checkpoints', 'Checkpoints (one per line)', { multiline: true, minRows: 2 })}
            {field('start', 'Window starts', when)}
            {field('end', 'Window ends', when)}
            {RULES.map(([key, label]) => (
              <Picker
                key={key}
                label={label}
                value={form[key]}
                onChange={set(key)}
                options={[
                  { id: 'yes', label: 'Yes' },
                  { id: 'no', label: 'No' },
                ]}
              />
            ))}
            {field('reason', 'Reason reference', { helperText: 'Reference of the reviewed document, no spaces.' })}
            {field('evidence', 'Evidence reference')}
            <SecurityOpsRefusal error={appoint.error} />
            {appoint.isSuccess && <Alert severity="success">Officer appointed.</Alert>}
            <Button
              variant="contained"
              onClick={submit}
              disabled={!valid || appoint.isPending}
              sx={{ minHeight: 48, alignSelf: 'flex-start' }}
            >
              Appoint officer
            </Button>
          </Stack>
        </Paper>
      )}
    </SecurityOpsPage>
  );
}
