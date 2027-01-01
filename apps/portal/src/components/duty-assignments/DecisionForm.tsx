/** One decision: give, correct or end. Every reference is picked from a list. */
import type { FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import type { AssignmentArea } from '@/lib/api/duty-assignments';
import { PagedSelect } from './PagedSelect';
import { CAPABILITIES, CAPABILITY_LABELS, decisionBody, type Draft } from './duty-assignment-model';

const ACTION_TITLES = { ISSUE: 'New assignment', CORRECT: 'Correct an assignment', REVOKE: 'End an assignment' };
const KINDS = ['department', 'class', 'subject'];

export function DecisionForm({
  area,
  schoolId,
  draft,
  saving,
  error,
  onChange,
  onSubmit,
  onCancel,
}: {
  area: AssignmentArea;
  schoolId: string;
  draft: Draft;
  saving: boolean;
  error: string | null;
  onChange: (next: Draft) => void;
  onSubmit: () => void;
  onCancel: () => void;
}) {
  const set = (patch: Partial<Draft>) => onChange({ ...draft, ...patch });
  const prior = draft.prior;
  const ending = draft.action === 'REVOKE';
  const pick = { area, schoolId };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  const text = (label: string, key: 'reason' | 'evidenceRef' | 'provenance', help?: string) => (
    <TextField required fullWidth label={label} value={draft[key]} helperText={help}
      onChange={(event) => set({ [key]: event.target.value })} inputProps={{ maxLength: 500 }} />
  );

  return (
    <Stack component="form" spacing={2} onSubmit={submit} noValidate>
      <Typography variant="h6" component="h2">{ACTION_TITLES[draft.action]}</Typography>
      {prior ? (
        <Typography>
          {prior.who_name ?? 'Name not recorded'}
          {area === 'staff' ? '' : `: ${prior.where_name ?? 'Dormitory'}, ${CAPABILITY_LABELS[draft.capability] ?? 'duty'}`}
          {area === 'staff' && ending ? `: ${prior.where_name ?? 'assignment'}` : ''}
        </Typography>
      ) : null}
      {area === 'staff' ? (
        <>
          {prior ? null : (
            <PagedSelect {...pick} label="Staff member" kind="employment" value={draft.employmentId}
              onChange={(employmentId) => set({ employmentId, targetId: '' })} />
          )}
          {ending ? null : (
            <TextField select label="Assign to" value={draft.kind}
              onChange={(event) => set({ kind: event.target.value, targetId: '' })}>
              {KINDS.map((kind) => (
                <MenuItem key={kind} value={kind} sx={{ minHeight: 48 }}>
                  {kind[0].toUpperCase() + kind.slice(1)}
                </MenuItem>
              ))}
            </TextField>
          )}
          {ending || !draft.employmentId ? null : (
            <PagedSelect {...pick} label="Name" kind={draft.kind} employmentId={draft.employmentId}
              value={draft.targetId} onChange={(targetId) => set({ targetId })} />
          )}
        </>
      ) : prior ? null : (
        <>
          <PagedSelect {...pick} label="Dormitory" kind="dormitory" value={draft.dormitoryId}
            onChange={(dormitoryId) => set({ dormitoryId })} />
          <PagedSelect {...pick} label="Staff member" kind="staff" value={draft.staffId}
            onChange={(staffId) => set({ staffId })} />
          <TextField select required label="Duty" value={draft.capability}
            onChange={(event) => set({ capability: event.target.value })}>
            {CAPABILITIES[area].map((c) => (
              <MenuItem key={c} value={c} sx={{ minHeight: 48 }}>{CAPABILITY_LABELS[c]}</MenuItem>
            ))}
          </TextField>
        </>
      )}
      <TextField required type="date" label={ending ? 'Ends on' : 'Starts on'} value={draft.from}
        onChange={(event) => set({ from: event.target.value })} InputLabelProps={{ shrink: true }} />
      {ending ? null : (
        <TextField type="date" label="Ends on (optional)" value={draft.to}
          onChange={(event) => set({ to: event.target.value })} InputLabelProps={{ shrink: true }} />
      )}
      {text('Reason', 'reason')}
      {text('Evidence reference', 'evidenceRef', 'A reference only. Never write health or welfare details.')}
      {text('Where the evidence comes from', 'provenance')}
      {error ? <Alert severity="error" role="alert">{error}</Alert> : null}
      <Stack direction="row" spacing={1}>
        <Button type="submit" variant="contained" sx={{ minHeight: 48 }} disabled={saving || !decisionBody(area, draft)}>
          Save decision
        </Button>
        {prior ? <Button onClick={onCancel} sx={{ minHeight: 48 }}>Cancel</Button> : null}
      </Stack>
    </Stack>
  );
}
