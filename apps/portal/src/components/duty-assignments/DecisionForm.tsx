/** One decision (issue, correct or end). One intent per unchanged attempt. */
import type { FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useCustodyDormitories } from '@/hooks/useBoarding/use-custody-dashboard';
import { fetchTargetOptions, type AssignmentArea } from '@/lib/api/duty-assignments';
import { OptionSelect, useOptions } from './OptionSelect';
import { CAPABILITIES, CAPABILITY_LABELS, decisionBody, type Draft } from './duty-assignment-model';

const ACTION_TITLES = { ISSUE: 'New assignment', CORRECT: 'Correct an assignment', REVOKE: 'End an assignment' };

export function DecisionForm({
  area,
  draft,
  people,
  saving,
  error,
  onChange,
  onSubmit,
  onCancel,
}: {
  area: AssignmentArea;
  draft: Draft;
  people: ReturnType<typeof useOptions>;
  saving: boolean;
  error: string | null;
  onChange: (next: Draft) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const dormitories = useCustodyDormitories(area !== 'hr');
  const targets = useOptions(['target', draft.kind], () => fetchTargetOptions(draft.kind), area === 'hr');
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  // A correction or an end must name the same subject as the row it replaces:
  // the dormitory, person and duty, or the employment. Only an end also fixes
  // a staff assignment's target (the server matches the prior row on these).
  const locked = draft.action !== 'ISSUE';
  const targetLocked = draft.action === 'REVOKE';
  const dormitoryOptions = {
    ...dormitories,
    data: dormitories.data?.map((d) => ({ id: d.id, label: d.name })),
  } as ReturnType<typeof useOptions>;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  const text = (label: string, key: 'reason' | 'evidenceRef' | 'provenance', help?: string) => (
    <TextField
      required
      fullWidth
      label={label}
      value={draft[key]}
      onChange={(event) => set({ [key]: event.target.value })}
      helperText={help}
      inputProps={{ maxLength: 500 }}
    />
  );

  return (
    <Stack component="form" spacing={2} onSubmit={submit} noValidate>
      <Typography variant="h6" component="h2">
        {ACTION_TITLES[draft.action]}
      </Typography>
      {area === 'hr' ? (
        <>
          <Alert severity="info">
            The employment list does not show names. Check the reference on the staff member&apos;s employment record
            before saving.
          </Alert>
          <OptionSelect label="Employment" value={draft.employmentId} query={people} disabled={locked}
            onChange={(employmentId) => set({ employmentId })} />
          <TextField select label="Assign to" value={draft.kind} disabled={targetLocked}
            onChange={(event) => set({ kind: event.target.value, targetId: '' })}>
            {['department', 'class', 'subject'].map((kind) => (
              <MenuItem key={kind} value={kind} sx={{ minHeight: 48 }}>
                {kind[0].toUpperCase() + kind.slice(1)}
              </MenuItem>
            ))}
          </TextField>
          <OptionSelect label="Name" value={draft.targetId} query={targets} disabled={targetLocked}
            onChange={(targetId) => set({ targetId })} />
        </>
      ) : (
        <>
          <OptionSelect label="Dormitory" value={draft.dormitoryId} query={dormitoryOptions} disabled={locked}
            onChange={(dormitoryId) => set({ dormitoryId })} />
          <OptionSelect label="Staff member" value={draft.staffId} query={people} disabled={locked}
            onChange={(staffId) => set({ staffId })} />
          <TextField select required label="Duty" value={draft.capability} disabled={locked}
            onChange={(event) => set({ capability: event.target.value })}>
            {CAPABILITIES[area].map((c) => (
              <MenuItem key={c} value={c} sx={{ minHeight: 48 }}>
                {CAPABILITY_LABELS[c]}
              </MenuItem>
            ))}
          </TextField>
        </>
      )}
      <TextField required type="date" label={draft.action === 'REVOKE' ? 'Ends on' : 'Starts on'} value={draft.from}
        onChange={(event) => set({ from: event.target.value })} InputLabelProps={{ shrink: true }} />
      {draft.action === 'REVOKE' ? null : (
        <TextField type="date" label="Ends on (optional)" value={draft.to}
          onChange={(event) => set({ to: event.target.value })} InputLabelProps={{ shrink: true }} />
      )}
      {text('Reason', 'reason')}
      {text('Evidence reference', 'evidenceRef', 'A reference only. Never write health or welfare details.')}
      {text('Where the evidence comes from', 'provenance')}
      {error ? (
        <Alert severity="error" role="alert">
          {error}
        </Alert>
      ) : null}
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" sx={{ minHeight: 48 }} disabled={saving || !decisionBody(area, draft)}>
          Save decision
        </Button>
        {draft.prior ? (
          <Button onClick={onCancel} sx={{ minHeight: 48 }}>
            Cancel
          </Button>
        ) : null}
      </Stack>
    </Stack>
  );
}
