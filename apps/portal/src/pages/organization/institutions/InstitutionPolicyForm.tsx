import { MenuItem, Stack, TextField } from '@mui/material';
import type { PolicyElements } from './institutionsApi';

/** Yes/No with no pre-selected answer: an unanswered question stays missing. */
function YesNo({ label, value, onChange }: { label: string; value: boolean | undefined; onChange: (v: boolean) => void }) {
  return (
    <TextField select label={label} value={value === undefined ? '' : value ? 'yes' : 'no'} onChange={(e) => onChange(e.target.value === 'yes')}>
      <MenuItem value="yes">Yes</MenuItem>
      <MenuItem value="no">No</MenuItem>
    </TextField>
  );
}

interface Props {
  form: PolicyElements;
  effectiveFrom: string;
  onEffectiveFrom: (value: string) => void;
  onChange: <K extends keyof PolicyElements>(element: K, patch: Partial<PolicyElements[K]>) => void;
}

/** US-62.3 fields: no value is pre-filled from the institution type. */
export function InstitutionPolicyForm({ form, effectiveFrom, onEffectiveFrom, onChange }: Props) {
  return (
    <Stack spacing={2}>
      <TextField label="Effective from" type="datetime-local" value={effectiveFrom} onChange={(e) => onEffectiveFrom(e.target.value)} InputLabelProps={{ shrink: true }} required />
      <TextField
        label="Age of majority (years)"
        type="number"
        value={form.age.age_of_majority_years ?? ''}
        onChange={(e) => onChange('age', { age_of_majority_years: e.target.value === '' ? undefined : Number(e.target.value) })}
        inputProps={{ min: 1, max: 40 }}
      />
      <YesNo label="Minors need an active guardian relationship" value={form.guardian.minor_requires_guardian} onChange={(v) => onChange('guardian', { minor_requires_guardian: v })} />
      <TextField select label="Guardian access to adult learners" value={form.guardian.adult_guardian_access ?? ''} onChange={(e) => onChange('guardian', { adult_guardian_access: e.target.value as 'explicit_grant_only' | 'none' })}>
        <MenuItem value="explicit_grant_only">Only with the adult’s own grant</MenuItem>
        <MenuItem value="none">Never</MenuItem>
      </TextField>
      <TextField label="Calendar" value={form.calendar.calendar_ref ?? ''} onChange={(e) => onChange('calendar', { calendar_ref: e.target.value || undefined })} />
      <TextField label="Time zone (e.g. Africa/Accra)" value={form.calendar.timezone ?? ''} onChange={(e) => onChange('calendar', { timezone: e.target.value || undefined })} />
      <TextField label="Grading scheme" value={form.grading.grading_scheme_ref ?? ''} onChange={(e) => onChange('grading', { grading_scheme_ref: e.target.value || undefined })} />
      <TextField select label="Attendance mode" value={form.attendance.attendance_mode ?? ''} onChange={(e) => onChange('attendance', { attendance_mode: e.target.value as 'daily' | 'per_session' })}>
        <MenuItem value="daily">Daily</MenuItem>
        <MenuItem value="per_session">Per session</MenuItem>
      </TextField>
      <YesNo label="Tell a minor’s guardian about absences" value={form.attendance.notify_guardian_of_minor_absence} onChange={(v) => onChange('attendance', { notify_guardian_of_minor_absence: v })} />
    </Stack>
  );
}
