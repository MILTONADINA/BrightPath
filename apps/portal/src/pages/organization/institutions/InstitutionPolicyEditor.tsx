import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  type PolicyElements,
  type PolicyVersion,
  listPolicyHistory,
  newIntent,
  publishPolicy,
} from './institutionsApi';
import { POLICY_FIELD_LABELS, type InstitutionErrorState, institutionErrorState } from './institutionErrors';
import { InstitutionStateNotice } from './InstitutionStateNotice';
import { InstitutionPolicyHistory } from './InstitutionPolicyHistory';

/** Yes/No with no pre-selected answer: an unanswered question stays missing. */
function YesNo({ label, value, onChange }: { label: string; value: boolean | undefined; onChange: (v: boolean) => void }) {
  return (
    <TextField select label={label} value={value === undefined ? '' : value ? 'yes' : 'no'} onChange={(e) => onChange(e.target.value === 'yes')}>
      <MenuItem value="yes">Yes</MenuItem>
      <MenuItem value="no">No</MenuItem>
    </TextField>
  );
}

const EMPTY: PolicyElements = { age: {}, guardian: {}, calendar: {}, grading: {}, attendance: {} };

/** US-62.3 policy editor: no value is pre-filled from the institution type. */
export function InstitutionPolicyEditor({ organizationId }: { organizationId: string }) {
  const [history, setHistory] = useState<PolicyVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadState, setLoadState] = useState<InstitutionErrorState | null>(null);
  const [form, setForm] = useState<PolicyElements>(EMPTY);
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<InstitutionErrorState | null>(null);
  const [intent, setIntent] = useState(newIntent);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setHistory((await listPolicyHistory(organizationId)).items);
      setLoadState(null);
    } catch (error) {
      setLoadState(institutionErrorState(error));
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    void load();
  }, [load]);

  const set = <K extends keyof PolicyElements>(element: K, patch: Partial<PolicyElements[K]>) => {
    setForm((f) => ({ ...f, [element]: { ...f[element], ...patch } }));
    setIntent(newIntent());
  };

  const publish = async () => {
    setSaving(true);
    setFailure(null);
    try {
      await publishPolicy(
        organizationId,
        {
          ...form,
          base_version_no: history[0]?.version_no ?? null,
          effective_from: effectiveFrom ? new Date(effectiveFrom).toISOString() : '',
        },
        intent,
      );
      setIntent(newIntent());
      await load();
    } catch (error) {
      setFailure(institutionErrorState(error));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <CircularProgress aria-label="Loading policy" />;
  if (loadState) return <InstitutionStateNotice state={loadState} />;

  return (
    <Box component="section" aria-labelledby="policy-editor-title" sx={{ maxWidth: 720 }}>
      <Typography id="policy-editor-title" variant="h5" component="h2" sx={{ mb: 1 }}>
        Institution policy
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Rules follow each learner’s age and relationships under this policy, not the institution type. Publishing creates
        a new version; earlier versions are kept.
      </Typography>

      {failure?.kind === 'incomplete' && (
        <Alert severity="warning" role="alert" sx={{ mb: 2 }}>
          <AlertTitle>The policy is incomplete</AlertTitle>
          Missing: {failure.missing.map((m) => POLICY_FIELD_LABELS[m] ?? m).join(', ')}
        </Alert>
      )}
      {failure && failure.kind !== 'incomplete' && <Box sx={{ mb: 2 }}><InstitutionStateNotice state={failure} /></Box>}

      <Stack spacing={2}>
        <TextField label="Effective from" type="datetime-local" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} InputLabelProps={{ shrink: true }} required />
        <TextField
          label="Age of majority (years)"
          type="number"
          value={form.age.age_of_majority_years ?? ''}
          onChange={(e) => set('age', { age_of_majority_years: e.target.value === '' ? undefined : Number(e.target.value) })}
          inputProps={{ min: 1, max: 40 }}
        />
        <YesNo label="Minors need an active guardian relationship" value={form.guardian.minor_requires_guardian} onChange={(v) => set('guardian', { minor_requires_guardian: v })} />
        <TextField select label="Guardian access to adult learners" value={form.guardian.adult_guardian_access ?? ''} onChange={(e) => set('guardian', { adult_guardian_access: e.target.value as 'explicit_grant_only' | 'none' })}>
          <MenuItem value="explicit_grant_only">Only with the adult’s own grant</MenuItem>
          <MenuItem value="none">Never</MenuItem>
        </TextField>
        <TextField label="Calendar" value={form.calendar.calendar_ref ?? ''} onChange={(e) => set('calendar', { calendar_ref: e.target.value || undefined })} />
        <TextField label="Time zone (e.g. Africa/Accra)" value={form.calendar.timezone ?? ''} onChange={(e) => set('calendar', { timezone: e.target.value || undefined })} />
        <TextField label="Grading scheme" value={form.grading.grading_scheme_ref ?? ''} onChange={(e) => set('grading', { grading_scheme_ref: e.target.value || undefined })} />
        <TextField select label="Attendance mode" value={form.attendance.attendance_mode ?? ''} onChange={(e) => set('attendance', { attendance_mode: e.target.value as 'daily' | 'per_session' })}>
          <MenuItem value="daily">Daily</MenuItem>
          <MenuItem value="per_session">Per session</MenuItem>
        </TextField>
        <YesNo label="Tell a minor’s guardian about absences" value={form.attendance.notify_guardian_of_minor_absence} onChange={(v) => set('attendance', { notify_guardian_of_minor_absence: v })} />
        <Box>
          <Button variant="contained" onClick={() => { void publish(); }} disabled={saving || !effectiveFrom}>
            {saving ? 'Publishing…' : 'Publish new version'}
          </Button>
        </Box>
      </Stack>

      <Typography variant="h6" component="h3" sx={{ mt: 4, mb: 1 }}>Version history</Typography>
      <InstitutionPolicyHistory versions={history} />
    </Box>
  );
}
