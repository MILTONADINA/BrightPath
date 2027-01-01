/**
 * Draft an attendance policy version (FR-011, LB-07-ATTENDANCE). Nothing has a
 * default: the school names its configured sessions, enables its statuses and
 * may set a correction window. There is no bulk-present switch and no default
 * status (BP-ATTENDANCE-BULK-001 stays disabled; FR-012).
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import TextField from '@mui/material/TextField';
import type { AttendancePolicyConfiguration, PolicyStatus } from '@/lib/api/attendance-configured';

const STATUSES: PolicyStatus[] = ['PRESENT', 'ABSENT', 'EXCUSED'];
const SESSION_ID = /^[a-z][a-z0-9_-]{0,63}$/;

/** Field errors for a draft; an empty list means the draft may be submitted. */
function draftErrors(sessionIds: string[], statuses: PolicyStatus[], windowDays: string): string[] {
  const errors: string[] = [];
  if (sessionIds.length === 0) errors.push('Add at least one session.');
  const bad = sessionIds.filter((id) => !SESSION_ID.test(id));
  if (bad.length) errors.push(`Invalid session id: ${bad.join(', ')} (lowercase letters, digits, - or _).`);
  if (new Set(sessionIds).size !== sessionIds.length) errors.push('Each session id may appear only once.');
  if (statuses.length === 0) errors.push('Enable at least one status.');
  if (windowDays !== '' && !/^\d+$/.test(windowDays)) errors.push('Correction window must be whole days.');
  if (windowDays !== '' && Number(windowDays) > 365) errors.push('Correction window is at most 365 days.');
  return errors;
}

interface PolicyDraftFormProps {
  busy: boolean;
  onSubmit: (configuration: AttendancePolicyConfiguration) => void;
}

export function PolicyDraftForm({ busy, onSubmit }: PolicyDraftFormProps) {
  const [sessionsText, setSessionsText] = useState('');
  const [statuses, setStatuses] = useState<PolicyStatus[]>([]);
  const [windowDays, setWindowDays] = useState('');
  const [secondPerson, setSecondPerson] = useState(false);
  const [touched, setTouched] = useState(false);

  const sessionIds = sessionsText
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const errors = draftErrors(sessionIds, statuses, windowDays);

  const toggle = (status: PolicyStatus) =>
    setStatuses((prev) => (prev.includes(status) ? prev.filter((s) => s !== status) : [...prev, status]));

  const submit = () => {
    setTouched(true);
    if (errors.length) return;
    onSubmit({
      sessions: sessionIds.map((id) => ({ id })),
      statuses: STATUSES.filter((s) => statuses.includes(s)),
      ...(windowDays !== '' ? { correction_window_days: Number(windowDays) } : {}),
      ...(secondPerson ? { correction_second_person: true } : {}),
    });
  };

  return (
    <Box component="form" noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }} onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <TextField
        label="Configured sessions"
        helperText="Session ids separated by commas, for example: morning, afternoon"
        value={sessionsText}
        onChange={(e) => setSessionsText(e.target.value)}
        size="small"
      />
      <Box>
        <FormLabel component="legend">Enabled statuses</FormLabel>
        <FormGroup row>
          {STATUSES.map((status) => (
            <FormControlLabel
              key={status}
              control={<Checkbox checked={statuses.includes(status)} onChange={() => toggle(status)} />}
              label={status.charAt(0) + status.slice(1).toLowerCase()}
            />
          ))}
        </FormGroup>
      </Box>
      <TextField
        label="Correction window (days, optional)"
        value={windowDays}
        onChange={(e) => setWindowDays(e.target.value)}
        size="small"
        inputMode="numeric"
      />
      <FormControlLabel
        control={<Checkbox checked={secondPerson} onChange={(e) => setSecondPerson(e.target.checked)} />}
        label="A correction waits for a second person"
      />
      {touched && errors.length > 0 && (
        <Alert severity="error" data-testid="draft-errors">
          {errors.map((e) => (
            <div key={e}>{e}</div>
          ))}
        </Alert>
      )}
      <Box>
        <Button type="submit" variant="contained" disabled={busy}>
          Save draft
        </Button>
      </Box>
    </Box>
  );
}
